/**
 * Appointment Service
 *
 * Core business logic for managing appointments
 */

import { prisma } from '../../config/database';
import { logger } from '../../utils/logger';
import { ConflictDetectionService } from './conflict-detection.service';

export interface CreateAppointmentData {
  trainerId: string;
  clientId: string;
  locationId: string;
  startTime: Date;
  endTime: Date;
  timezone: string;
  type?: string;
  notes?: string;
  createdBy?: 'ai' | 'manual' | 'client_portal';
  callSid?: string;
}

export interface UpdateAppointmentData {
  startTime?: Date;
  endTime?: Date;
  locationId?: string;
  type?: string;
  status?: string;
  notes?: string;
}

export class AppointmentService {
  private conflictDetector: ConflictDetectionService;

  constructor() {
    this.conflictDetector = new ConflictDetectionService();
  }

  /**
   * Create a new appointment
   */
  async createAppointment(data: CreateAppointmentData) {
    logger.info('Creating appointment:', {
      trainerId: data.trainerId,
      clientId: data.clientId,
      startTime: data.startTime,
    });

    // Check for conflicts
    const conflicts = await this.conflictDetector.checkConflicts(
      data.trainerId,
      data.startTime,
      data.endTime
    );

    if (conflicts.length > 0) {
      throw new Error(`Appointment conflicts detected: ${conflicts.map(c => c.reason).join(', ')}`);
    }

    // Create appointment
    const appointment = await prisma.appointment.create({
      data: {
        trainerId: data.trainerId,
        clientId: data.clientId,
        locationId: data.locationId,
        startTime: data.startTime,
        endTime: data.endTime,
        timezone: data.timezone,
        type: data.type || 'training',
        status: 'scheduled',
        notes: data.notes,
        createdBy: data.createdBy || 'manual',
        callSid: data.callSid,
      },
      include: {
        client: {
          select: {
            fullName: true,
            phoneNumber: true,
            email: true,
          },
        },
        location: {
          select: {
            name: true,
            address: true,
          },
        },
      },
    });

    logger.info('Appointment created successfully:', { appointmentId: appointment.id });

    return appointment;
  }

  /**
   * Get appointment by ID
   */
  async getAppointmentById(appointmentId: string, trainerId: string) {
    const appointment = await prisma.appointment.findFirst({
      where: {
        id: appointmentId,
        trainerId,
      },
      include: {
        client: {
          select: {
            id: true,
            fullName: true,
            phoneNumber: true,
            email: true,
          },
        },
        location: {
          select: {
            id: true,
            name: true,
            address: true,
            color: true,
          },
        },
        externalCalendarEvents: {
          select: {
            provider: true,
            externalEventId: true,
            lastSyncedAt: true,
          },
        },
      },
    });

    if (!appointment) {
      throw new Error('Appointment not found');
    }

    return appointment;
  }

  /**
   * List appointments for a trainer
   */
  async listAppointments(
    trainerId: string,
    options: {
      startDate?: Date;
      endDate?: Date;
      status?: string;
      clientId?: string;
      locationId?: string;
      limit?: number;
      offset?: number;
    } = {}
  ) {
    const where: any = { trainerId };

    if (options.startDate || options.endDate) {
      where.startTime = {};
      if (options.startDate) {
        where.startTime.gte = options.startDate;
      }
      if (options.endDate) {
        where.startTime.lte = options.endDate;
      }
    }

    if (options.status) {
      where.status = options.status;
    }

    if (options.clientId) {
      where.clientId = options.clientId;
    }

    if (options.locationId) {
      where.locationId = options.locationId;
    }

    const appointments = await prisma.appointment.findMany({
      where,
      include: {
        client: {
          select: {
            id: true,
            fullName: true,
            phoneNumber: true,
          },
        },
        location: {
          select: {
            id: true,
            name: true,
            color: true,
          },
        },
      },
      orderBy: {
        startTime: 'asc',
      },
      take: options.limit || 100,
      skip: options.offset || 0,
    });

    return appointments;
  }

  /**
   * Update appointment
   */
  async updateAppointment(
    appointmentId: string,
    trainerId: string,
    data: UpdateAppointmentData
  ) {
    logger.info('Updating appointment:', { appointmentId, trainerId });

    // Verify appointment exists and belongs to trainer
    const existing = await this.getAppointmentById(appointmentId, trainerId);

    // If time is being changed, check for conflicts
    if (data.startTime || data.endTime) {
      const startTime = data.startTime || existing.startTime;
      const endTime = data.endTime || existing.endTime;

      const conflicts = await this.conflictDetector.checkConflicts(
        trainerId,
        startTime,
        endTime,
        appointmentId // Exclude current appointment from conflict check
      );

      if (conflicts.length > 0) {
        throw new Error(`Update conflicts detected: ${conflicts.map(c => c.reason).join(', ')}`);
      }
    }

    // Update appointment
    const updated = await prisma.appointment.update({
      where: { id: appointmentId },
      data,
      include: {
        client: true,
        location: true,
      },
    });

    logger.info('Appointment updated successfully:', { appointmentId });

    return updated;
  }

  /**
   * Cancel appointment
   */
  async cancelAppointment(
    appointmentId: string,
    trainerId: string,
    reason?: string
  ) {
    logger.info('Cancelling appointment:', { appointmentId, trainerId });

    const appointment = await prisma.appointment.update({
      where: {
        id: appointmentId,
        trainerId,
      },
      data: {
        status: 'cancelled',
        cancelledAt: new Date(),
        cancellationReason: reason,
      },
    });

    logger.info('Appointment cancelled successfully:', { appointmentId });

    return appointment;
  }

  /**
   * Mark appointment as completed
   */
  async completeAppointment(appointmentId: string, trainerId: string) {
    logger.info('Completing appointment:', { appointmentId, trainerId });

    const appointment = await prisma.appointment.update({
      where: {
        id: appointmentId,
        trainerId,
      },
      data: {
        status: 'completed',
      },
    });

    logger.info('Appointment completed successfully:', { appointmentId });

    return appointment;
  }

  /**
   * Get upcoming appointments
   */
  async getUpcomingAppointments(trainerId: string, limit = 10) {
    const now = new Date();

    return await prisma.appointment.findMany({
      where: {
        trainerId,
        startTime: {
          gte: now,
        },
        status: {
          in: ['scheduled', 'confirmed'],
        },
      },
      include: {
        client: {
          select: {
            fullName: true,
            phoneNumber: true,
          },
        },
        location: {
          select: {
            name: true,
          },
        },
      },
      orderBy: {
        startTime: 'asc',
      },
      take: limit,
    });
  }
}

// Export singleton instance
export const appointmentService = new AppointmentService();
