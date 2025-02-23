"use client"

import React from 'react';
import { SupabaseClient } from '@supabase/supabase-js';

export interface LocationType {
  name: string;
  color: string;
  selfColor: string;
}

export interface LocationTypes {
  [key: string]: LocationType;
}

export interface AvailabilitySlot {
  location: keyof LocationTypes;
  self: boolean;
}

export interface ProcessedAvailability {
  workLocationId: string;
  calendarDate: string;
  startTime: string;
  endTime: string;
  isSelfTraining: boolean;
}

export const LOCATION_IDS = {
  planetFitness: '11111111-1111-1111-1111-111111111111',
  twentyFourHr: '22222222-2222-2222-2222-222222222222',
  other: '33333333-3333-3333-3333-333333333333'
} as const;

export const ID_TO_LOCATION_MAP = Object.entries(LOCATION_IDS).reduce((acc, [key, value]) => {
  acc[value] = key as keyof LocationTypes;
  return acc;
}, {} as { [key: string]: keyof LocationTypes });

export const LOCATIONS: LocationTypes = {
  planetFitness: {
    name: 'Planet Fitness',
    color: '#9E7DFF',
    selfColor: '#D4C4FF',
  },
  twentyFourHr: {
    name: '24 Hr Fitness',
    color: '#4A90E2',
    selfColor: '#B7D9FF',
  },
  other: {
    name: 'Other',
    color: '#50C878',
    selfColor: '#A8E6CF',
  }
};

export const convertDbTimeToGridIndex = (timeStr: string): number => {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return (hours - 6) * 2 + (minutes === 30 ? 1 : 0);
};

export interface DbAvailability {
  work_location_id: string;
  calendar_date: string;
  start_time: string;
  end_time: string;
  is_self_training: boolean;
}

export const populateAvailabilityGrid = (
  dbAvailability: DbAvailability[],
  weekDays: { date: number; month: string }[]
): (AvailabilitySlot | null)[][] => {
  // Initialize empty grid
  const grid: (AvailabilitySlot | null)[][] = Array(7).fill(null).map(() => Array(33).fill(null));
  
  dbAvailability.forEach(slot => {
    const slotDate = new Date(slot.calendar_date);
    
    // Find the matching day in weekDays
    const dayIndex = weekDays.findIndex(day => {
      const weekDayDate = new Date(slotDate);
      return day.date === weekDayDate.getDate() && 
             day.month === new Intl.DateTimeFormat('en-US', { month: 'short' }).format(weekDayDate);
    });
    
    if (dayIndex === -1) {
      console.log('No matching day found for:', slot.calendar_date);
      return;
    }

    const startIndex = convertDbTimeToGridIndex(slot.start_time);
    const endIndex = convertDbTimeToGridIndex(slot.end_time);
    const location = ID_TO_LOCATION_MAP[slot.work_location_id];

    if (!location) {
      console.error(`Unknown location ID: ${slot.work_location_id}`);
      return;
    }

    // Fill in the grid slots
    for (let i = startIndex; i < endIndex; i++) {
      grid[dayIndex][i] = {
        location,
        self: slot.is_self_training
      };
    }
  });

  return grid;
};

export const processAvailabilityGrid = (
  availability: (AvailabilitySlot | null)[][],
  weekDays: { date: number; month: string }[]
): ProcessedAvailability[] => {
  if (!availability?.length || !weekDays?.length) {
    console.error('Invalid input to processAvailabilityGrid:', { availability, weekDays });
    return [];
  }

  const processed: ProcessedAvailability[] = [];
  
  availability.forEach((day, dayIndex) => {
    if (dayIndex >= weekDays.length) {
      console.error('Day index out of bounds:', dayIndex);
      return;
    }

    let currentSlot: AvailabilitySlot | null = null;
    let startSlotIndex: number | null = null;
    
    const addAvailabilityBlock = (endSlotIndex: number) => {
      if (currentSlot && startSlotIndex !== null) {
        const monthIndex = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
          .indexOf(weekDays[dayIndex].month);
        
        if (monthIndex === -1) {
          console.error('Invalid month:', weekDays[dayIndex].month);
          return;
        }

        const date = new Date(2025, monthIndex, weekDays[dayIndex].date);
        
        const startHour = Math.floor(startSlotIndex / 2) + 6;
        const startMinute = (startSlotIndex % 2) * 30;
        const endHour = Math.floor(endSlotIndex / 2) + 6;
        const endMinute = (endSlotIndex % 2) * 30;

        // Ensure the location ID exists
        const locationId = LOCATION_IDS[currentSlot.location as keyof typeof LOCATION_IDS];
        if (!locationId) {
          console.error('Invalid location:', currentSlot.location);
          return;
        }

        const block = {
          workLocationId: locationId,
          calendarDate: date.toISOString().split('T')[0],
          startTime: `${String(startHour).padStart(2, '0')}:${String(startMinute).padStart(2, '0')}`,
          endTime: `${String(endHour).padStart(2, '0')}:${String(endMinute).padStart(2, '0')}`,
          isSelfTraining: currentSlot.self
        };

        processed.push(block);
      }
    };

    // Process each time slot in the day
    day.forEach((slot, slotIndex) => {
      if (!slot) {
        if (currentSlot) {
          addAvailabilityBlock(slotIndex);
          currentSlot = null;
          startSlotIndex = null;
        }
      } else {
        if (!currentSlot) {
          currentSlot = slot;
          startSlotIndex = slotIndex;
        } else if (
          currentSlot.location !== slot.location ||
          currentSlot.self !== slot.self
        ) {
          addAvailabilityBlock(slotIndex);
          currentSlot = slot;
          startSlotIndex = slotIndex;
        }
      }
    });

    // Handle the last block if it exists
    if (currentSlot) {
      addAvailabilityBlock(day.length);
    }
  });

  return processed;
};

// No major changes needed to the existing file
// Ensure these types and functions remain the same


export const saveAvailability = async (
  supabase: SupabaseClient,
  ownerId: string,
  availability: ProcessedAvailability[]
): Promise<void> => {
  if (!availability.length) {
    console.log('No availability data to save');
    return;
  }

  try {
    // Prepare the data for insertion
    const insertData = availability.map(slot => ({
      owner_id: ownerId,
      work_location_id: slot.workLocationId,
      calendar_date: slot.calendarDate,
      start_time: slot.startTime + ':00',
      end_time: slot.endTime + ':00',
      is_self_training: slot.isSelfTraining
    }));

    // Insert new availability using upsert
    const { error: upsertError, data } = await supabase
      .from('owner_availability')
      .upsert(insertData, {
        onConflict: 'owner_id,work_location_id,calendar_date,start_time', // Unique constraint
        ignoreDuplicates: false // Update if exists
      });

    if (upsertError) {
      console.error('Upsert error:', upsertError);
      throw upsertError;
    }

    console.log('Successfully saved availability:', data);
  } catch (error) {
    console.error('Error in saveAvailability:', error);
    throw error;
  }
};

export const saveIndividualAvailability = async (
  supabase: SupabaseClient,
  ownerId: string,
  slot: {
    workLocationId: string;
    calendarDate: string;
    startTime: string;
    endTime: string;
    isSelfTraining: boolean;
  }
): Promise<void> => {
  try {
    const insertData = {
      owner_id: ownerId,
      work_location_id: slot.workLocationId,
      calendar_date: slot.calendarDate,
      start_time: slot.startTime + ':00',
      end_time: slot.endTime + ':00',
      is_self_training: slot.isSelfTraining
    };

    const { error } = await supabase
      .from('owner_availability')
      .upsert(insertData, {
        onConflict: 'owner_id,work_location_id,calendar_date,start_time',
        ignoreDuplicates: false
      });

    if (error) {
      console.error('Error saving individual availability:', error);
      throw error;
    }
  } catch (error) {
    console.error('Error in saveIndividualAvailability:', error);
    throw error;
  }
};

// Add this function to the existing AvailabilityHelpers.tsx

export const retrieveAvailability = async (
  supabase: SupabaseClient, 
  ownerId: string, 
  startDate: string, 
  endDate: string
): Promise<DbAvailability[]> => {
  try {
    const { data, error } = await supabase
      .from('owner_availability')
      .select('*')
      .eq('owner_id', ownerId)
      .gte('calendar_date', startDate)
      .lte('calendar_date', endDate);

    if (error) {
      console.error('Error retrieving availability:', error);
      throw error;
    }

    // Map the database results to DbAvailability type
    return data.map(item => ({
      work_location_id: item.work_location_id,
      calendar_date: item.calendar_date,
      start_time: item.start_time.slice(0, 5),
      end_time: item.end_time.slice(0, 5),
      is_self_training: item.is_self_training
    }));
  } catch (error) {
    console.error('Unexpected error in retrieveAvailability:', error);
    return [];
  }
};