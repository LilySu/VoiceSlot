import React, { useState, useEffect } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { useToast } from '../components/ui/use-toast';
import {
  LocationTypes,
  AvailabilitySlot,
  LOCATIONS,
  LOCATION_IDS,
  populateAvailabilityGrid,
  processAvailabilityGrid,
  saveAvailability,
  saveIndividualAvailability
} from '../contexts/AvailabilityHelpers';
import { useRouter } from 'next/router';

const AvailabilityPage = () => {
  const { user } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(true);
  const [selectedLocation, setSelectedLocation] = useState<keyof LocationTypes>('planetFitness');
  const [isSelf, setIsSelf] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [mobileView, setMobileView] = useState(false);

  // Calculate grid dimensions based on viewport
  const screenHeight = typeof window !== 'undefined' ? window.innerHeight : 900;
  const headerHeight = 160;
  const availableHeight = screenHeight - headerHeight;
  const slotHeight = Math.floor(availableHeight / 16);

  const [availability, setAvailability] = useState<(AvailabilitySlot | null)[][]>(
    Array(7).fill(null).map(() => Array(33).fill(null))
  );

  const displayDays = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(selectedDate);
    date.setDate(selectedDate.getDate() + i);
    return date;
  });

  // Format week days for the grid
  const weekDays = displayDays.map(date => ({
    date: date.getDate(),
    month: new Intl.DateTimeFormat('en-US', { month: 'short' }).format(date)
  }));

  const timeSlots = Array.from({ length: 32 }, (_, i) => {
    const hour = Math.floor(i / 2) + 6;
    const minutes = i % 2 === 0 ? '00' : '30';
    return `${hour.toString().padStart(2, '0')}:${minutes}`;
  });

  // Fetch existing availability
  useEffect(() => {
    const fetchAvailability = async () => {
      if (!user) return;
      
      setIsLoading(true);
      try {
        const startDate = displayDays[0].toISOString().split('T')[0];
        const endDate = displayDays[displayDays.length - 1].toISOString().split('T')[0];

        const { data, error } = await supabase
          .from('owner_availability')
          .select('*')
          .eq('owner_id', user.id)
          .gte('calendar_date', startDate)
          .lte('calendar_date', endDate);

        if (error) throw error;

        const initialGrid = populateAvailabilityGrid(
          data.map(item => ({
            work_location_id: item.work_location_id,
            calendar_date: item.calendar_date,
            start_time: item.start_time,
            end_time: item.end_time,
            is_self_training: item.is_self_training
          })),
          weekDays
        );
        
        setAvailability(initialGrid);
      } catch (error) {
        console.error('Error fetching availability:', error);
        toast({
          title: "Error",
          description: "Failed to load availability data.",
          variant: "destructive",
        });
      } finally {
        setIsLoading(false);
      }
    };

    fetchAvailability();
  }, [user, displayDays, weekDays]);

  // Window resize effect
  useEffect(() => {
    const updateDimensions = () => {
      setMobileView(window.innerWidth < 768);
    };

    window.addEventListener('resize', updateDimensions);
    updateDimensions();
    return () => window.removeEventListener('resize', updateDimensions);
  }, []);

  const navigateDays = (direction: 'prev' | 'next') => {
    const newDate = new Date(selectedDate);
    const daysToAdd = direction === 'next' ? 7 : -7;
    newDate.setDate(selectedDate.getDate() + daysToAdd);
    setSelectedDate(newDate);
  };

  const toggleTimeSlot = async (dayIndex: number, timeIndex: number) => {
    if (!selectedLocation || !user) {
      toast({
        description: "Please select a location first."
      });
      return;
    }
  
    try {
      // Update local state
      setAvailability(prev => {
        const newAvailability = [...prev];
        newAvailability[dayIndex] = [...prev[dayIndex]];
        const currentValue = newAvailability[dayIndex][timeIndex];
        
        const newValue = currentValue === null 
          ? { location: selectedLocation, self: isSelf }
          : currentValue.location === selectedLocation && currentValue.self === isSelf 
            ? null 
            : { location: selectedLocation, self: isSelf };
        
        newAvailability[dayIndex][timeIndex] = newValue;
        return newAvailability;
      });
  
      // If we're adding a new slot (not removing one), save to database
      const selectedDay = displayDays[dayIndex];
      const hour = Math.floor(timeIndex / 2) + 6;
      const minute = (timeIndex % 2) * 30;
      
      // Create the availability object matching ProcessedAvailability interface
      const availabilityData = {
        workLocationId: LOCATION_IDS[selectedLocation as keyof typeof LOCATION_IDS],
        calendarDate: selectedDay.toISOString().split('T')[0],
        startTime: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
        endTime: minute === 30 
          ? `${String(hour + 1).padStart(2, '0')}:00`
          : `${String(hour).padStart(2, '0')}:30`,
        isSelfTraining: isSelf
      };
  
      // Save to database using the helper function
      await saveAvailability(supabase, user.id, [availabilityData]);
  
    } catch (error) {
      console.error('Error toggling time slot:', error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to save availability."
      });
    }
  };

  const handleSave = async () => {
    if (!user) return;
    
    try {
      const processed = processAvailabilityGrid(availability, weekDays);
      await saveAvailability(supabase, user.id, processed);
      
      toast({
        description: "Availability saved successfully."
      });
      
      router.push('/calendar');
    } catch (error) {
      console.error('Error saving availability:', error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to save availability."
      });
    }
  };

  return (
    <div className="h-screen flex flex-col">
      {/* Header */}
      <div className="flex-none p-4 bg-white border-b">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Calendar className="h-5 w-5" style={{ color: LOCATIONS.planetFitness.color }} />
            <h1 className="text-lg font-semibold">Set Your Availability</h1>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => router.push('/calendar')}
              className="px-4 py-2 rounded-lg border hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              className="px-4 py-2 rounded-lg text-white"
              style={{ backgroundColor: LOCATIONS.planetFitness.color }}
            >
              Save Changes
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {Object.entries(LOCATIONS).map(([key, location]) => (
            <button
              key={key}
              className={`px-3 py-1.5 rounded-full text-sm font-medium transition-all
                ${selectedLocation === key ? 'text-white' : 'text-gray-600 hover:bg-gray-100'}`}
              style={{
                backgroundColor: selectedLocation === key ? location.color : 'transparent',
                border: `2px solid ${location.color}`
              }}
              onClick={() => setSelectedLocation(key as keyof LocationTypes)}
            >
              {location.name}
            </button>
          ))}
          
          <button
            className={`px-3 py-1.5 rounded-full text-sm font-medium transition-all
              ${isSelf ? 'bg-gray-800 text-white' : 'text-gray-600 hover:bg-gray-100'}`}
            style={{
              border: '2px solid #1f2937'
            }}
            onClick={() => setIsSelf(!isSelf)}
          >
            Self Training
          </button>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="flex-1 flex flex-col min-h-0">
        {/* Week navigation */}
        <div className="flex-none bg-white border-b sticky top-0 z-10">
          <div className="flex items-center">
            <button
              onClick={() => navigateDays('prev')}
              className="flex-none px-2 py-4 hover:bg-gray-100"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>

            <div className="flex-1 grid grid-cols-7">
              {displayDays.map((day, i) => (
                <div key={i} className="p-2 text-center border-r last:border-r-0">
                  <div className="text-sm font-medium">
                    {new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(day)}
                  </div>
                  <div className="text-xs text-gray-500">
                    {new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(day)}
                  </div>
                </div>
              ))}
            </div>

            <button
              onClick={() => navigateDays('next')}
              className="flex-none px-2 py-4 hover:bg-gray-100"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Time grid */}
        <div className="flex-1 overflow-hidden">
          <div className="flex h-full">
            {/* Time column */}
            <div className="w-20 shrink-0 bg-white border-r sticky left-0 z-10">
              {timeSlots.map((time, i) => (
                <div 
                  key={i}
                  className="border-b flex items-center justify-end pr-2"
                  style={{ height: `${slotHeight}px` }}
                >
                  <span className="text-xs text-gray-500">
                    {new Date(`2025-01-01T${time}`).toLocaleTimeString([], { 
                      hour: 'numeric',
                      minute: '2-digit'
                    })}
                  </span>
                </div>
              ))}
            </div>

            {/* Grid */}
            <div className="flex-1 grid grid-cols-7">
              {displayDays.map((_, dayIndex) => (
                <div key={dayIndex} className="border-r last:border-r-0">
                  {timeSlots.map((_, timeIndex) => {
                    const currentValue = availability[dayIndex]?.[timeIndex];
                    return (
                      <div
                        key={timeIndex}
                        onClick={() => toggleTimeSlot(dayIndex, timeIndex)}
                        className={`
                          border-b cursor-pointer transition-colors
                          ${currentValue ? 'bg-opacity-50' : 'hover:bg-gray-50'}
                        `}
                        style={{
                          height: `${slotHeight}px`,
                          backgroundColor: currentValue
                            ? currentValue.self
                              ? LOCATIONS[currentValue.location].selfColor
                              : LOCATIONS[currentValue.location].color
                            : undefined
                        }}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AvailabilityPage;