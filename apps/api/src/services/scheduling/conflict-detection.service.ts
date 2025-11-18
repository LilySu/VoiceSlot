/**
 * Conflict Detection Service
 *
 * Detects scheduling conflicts based on:
 * - Existing appointments
 * - Trainer availability
 * - Buffer time requirements
 */

import { prisma } from '../../config/database';
import { logger } from '../../utils/logger';

export interface Conflict {
  type: 'appointment' | 'availability' | 'buffer';
  reason: string;
  conflictingId?: string;
}

export class ConflictDetectionService {
  /**
   * Check for scheduling conflicts
   */
  async checkConflicts(
    trainerId: string,
    proposedStart: Date,
    proposedEnd: Date,
    excludeAppointmentId?: string
  ): Promise<Conflict[]> {
    logger.debug('Checking conflicts:', {
      trainerId,
      proposedStart,
      proposedEnd,
    });

    const conflicts: Conflict[] = [];

    // 1. Check against existing appointments
    const appointmentConflicts = await this.checkAppointmentConflicts(
      trainerId,
      proposedStart,
      proposedEnd,
      excludeAppointmentId
    );
    conflicts.push(...appointmentConflicts);

    // 2. Check against trainer availability
    const availabilityConflicts = await this.checkAvailabilityConflicts(
      trainerId,
      proposedStart,
      proposedEnd
    );
    conflicts.push(...availabilityConflicts);

    // 3. Check buffer time requirements
    if (!excludeAppointmentId) {
      const bufferConflicts = await this.checkBufferTimeConflicts(
        trainerId,
        proposedStart,
        proposedEnd
      );
      conflicts.push(...bufferConflicts);
    }

    return conflicts;
  }

  /**
   * Check for overlapping appointments
   */
  private async checkAppointmentConflicts(
    trainerId: string,
    proposedStart: Date,
    proposedEnd: Date,
    excludeAppointmentId?: string
  ): Promise<Conflict[]> {
    const conflicts: Conflict[] = [];

    // Find overlapping appointments
    const overlappingAppointments = await prisma.appointment.findMany({
      where: {
        trainerId,
        status: {
          in: ['scheduled', 'confirmed'],
        },
        ...(excludeAppointmentId && {
          id: { not: excludeAppointmentId },
        }),
        OR: [
          // Proposed time starts during existing appointment
          {
            startTime: { lte: proposedStart },
            endTime: { gt: proposedStart },
          },
          // Proposed time ends during existing appointment
          {
            startTime: { lt: proposedEnd },
            endTime: { gte: proposedEnd },
          },
          // Proposed time completely contains existing appointment
          {
            startTime: { gte: proposedStart },
            endTime: { lte: proposedEnd },
          },
        ],
      },
      include: {
        client: {
          select: { fullName: true },
        },
      },
    });

    for (const appointment of overlappingAppointments) {
      conflicts.push({
        type: 'appointment',
        reason: `Conflicts with existing appointment for ${appointment.client?.fullName} at ${appointment.startTime.toISOString()}`,
        conflictingId: appointment.id,
      });
    }

    return conflicts;
  }

  /**
   * Check if proposed time falls within trainer's availability
   */
  private async checkAvailabilityConflicts(
    trainerId: string,
    proposedStart: Date,
    proposedEnd: Date
  ): Promise<Conflict[]> {
    const conflicts: Conflict[] = [];

    // Get day of week (0 = Sunday, 6 = Saturday)
    const dayOfWeek = proposedStart.getDay();

    // Format times as HH:mm
    const startTime = proposedStart.toTimeString().slice(0, 5);
    const endTime = proposedEnd.toTimeString().slice(0, 5);

    // Check date-specific overrides first
    const dateStr = proposedStart.toISOString().split('T')[0];
    const override = await prisma.availabilityOverride.findFirst({
      where: {
        trainerId,
        specificDate: new Date(dateStr),
        isAvailable: true,
      },
    });

    if (override) {
      // Check if proposed time is within override window
      if (
        override.startTime &&
        override.endTime &&
        (startTime < override.startTime || endTime > override.endTime)
      ) {
        conflicts.push({
          type: 'availability',
          reason: `Outside availability override window (${override.startTime} - ${override.endTime})`,
        });
      }
      return conflicts;
    }

    // Check if there's a blocking override
    const blockingOverride = await prisma.availabilityOverride.findFirst({
      where: {
        trainerId,
        specificDate: new Date(dateStr),
        isAvailable: false,
      },
    });

    if (blockingOverride) {
      conflicts.push({
        type: 'availability',
        reason: `Trainer is unavailable on this date (${blockingOverride.reason || 'blocked'})`,
      });
      return conflicts;
    }

    // Check recurring availability patterns
    const availabilityPatterns = await prisma.availabilityPattern.findMany({
      where: {
        trainerId,
        dayOfWeek,
        isActive: true,
      },
    });

    if (availabilityPatterns.length === 0) {
      conflicts.push({
        type: 'availability',
        reason: 'No availability configured for this day of week',
      });
      return conflicts;
    }

    // Check if proposed time falls within any availability window
    const isWithinAvailability = availabilityPatterns.some(
      (pattern) =>
        startTime >= pattern.startTime && endTime <= pattern.endTime
    );

    if (!isWithinAvailability) {
      conflicts.push({
        type: 'availability',
        reason: `Outside trainer's availability windows for ${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][dayOfWeek]}`,
      });
    }

    return conflicts;
  }

  /**
   * Check buffer time requirements
   */
  private async checkBufferTimeConflicts(
    trainerId: string,
    proposedStart: Date,
    proposedEnd: Date
  ): Promise<Conflict[]> {
    const conflicts: Conflict[] = [];

    // Get trainer's buffer time setting
    const trainer = await prisma.trainer.findUnique({
      where: { id: trainerId },
      select: { bufferTimeMinutes: true },
    });

    if (!trainer || trainer.bufferTimeMinutes === 0) {
      return conflicts;
    }

    const bufferMs = trainer.bufferTimeMinutes * 60 * 1000;

    // Check appointments before proposed time
    const beforeAppointments = await prisma.appointment.findMany({
      where: {
        trainerId,
        status: { in: ['scheduled', 'confirmed'] },
        endTime: {
          gt: new Date(proposedStart.getTime() - bufferMs),
          lte: proposedStart,
        },
      },
      orderBy: { endTime: 'desc' },
      take: 1,
    });

    if (beforeAppointments.length > 0) {
      const prevAppointment = beforeAppointments[0];
      const timeSincePrev = proposedStart.getTime() - prevAppointment.endTime.getTime();

      if (timeSincePrev < bufferMs) {
        conflicts.push({
          type: 'buffer',
          reason: `Insufficient buffer time before appointment (requires ${trainer.bufferTimeMinutes} minutes)`,
          conflictingId: prevAppointment.id,
        });
      }
    }

    // Check appointments after proposed time
    const afterAppointments = await prisma.appointment.findMany({
      where: {
        trainerId,
        status: { in: ['scheduled', 'confirmed'] },
        startTime: {
          gte: proposedEnd,
          lt: new Date(proposedEnd.getTime() + bufferMs),
        },
      },
      orderBy: { startTime: 'asc' },
      take: 1,
    });

    if (afterAppointments.length > 0) {
      const nextAppointment = afterAppointments[0];
      const timeUntilNext = nextAppointment.startTime.getTime() - proposedEnd.getTime();

      if (timeUntilNext < bufferMs) {
        conflicts.push({
          type: 'buffer',
          reason: `Insufficient buffer time after appointment (requires ${trainer.bufferTimeMinutes} minutes)`,
          conflictingId: nextAppointment.id,
        });
      }
    }

    return conflicts;
  }

  /**
   * Get available time slots for a specific date
   */
  async getAvailableSlots(
    trainerId: string,
    date: Date,
    sessionDuration: number = 60
  ) {
    logger.debug('Getting available slots:', {
      trainerId,
      date,
      sessionDuration,
    });

    // Get trainer settings
    const trainer = await prisma.trainer.findUnique({
      where: { id: trainerId },
      select: {
        sessionDurationMinutes: true,
        bufferTimeMinutes: true,
        timezone: true,
      },
    });

    if (!trainer) {
      throw new Error('Trainer not found');
    }

    const duration = sessionDuration || trainer.sessionDurationMinutes;
    const dayOfWeek = date.getDay();

    // Get availability for this day
    const patterns = await prisma.availabilityPattern.findMany({
      where: {
        trainerId,
        dayOfWeek,
        isActive: true,
      },
    });

    if (patterns.length === 0) {
      return [];
    }

    // Get existing appointments for this day
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const appointments = await prisma.appointment.findMany({
      where: {
        trainerId,
        startTime: {
          gte: startOfDay,
          lte: endOfDay,
        },
        status: { in: ['scheduled', 'confirmed'] },
      },
    });

    // Generate available slots
    const availableSlots: Date[] = [];

    for (const pattern of patterns) {
      const [startHour, startMinute] = pattern.startTime.split(':').map(Number);
      const [endHour, endMinute] = pattern.endTime.split(':').map(Number);

      const slotStart = new Date(date);
      slotStart.setHours(startHour, startMinute, 0, 0);

      const windowEnd = new Date(date);
      windowEnd.setHours(endHour, endMinute, 0, 0);

      // Generate slots
      while (slotStart.getTime() + duration * 60 * 1000 <= windowEnd.getTime()) {
        const slotEnd = new Date(slotStart.getTime() + duration * 60 * 1000);

        // Check if slot conflicts with existing appointments
        const conflicts = await this.checkConflicts(
          trainerId,
          slotStart,
          slotEnd
        );

        if (conflicts.length === 0) {
          availableSlots.push(new Date(slotStart));
        }

        // Move to next slot (including buffer time)
        slotStart.setTime(
          slotStart.getTime() +
            duration * 60 * 1000 +
            trainer.bufferTimeMinutes * 60 * 1000
        );
      }
    }

    return availableSlots;
  }
}

// Export singleton instance
export const conflictDetectionService = new ConflictDetectionService();
