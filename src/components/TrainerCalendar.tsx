import React, { useState, useEffect } from 'react';
import { Calendar, ChevronLeft, ChevronRight, ChevronUp, ChevronDown } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { useRouter } from 'next/router';
import { format, parse, startOfDay, endOfDay } from 'date-fns';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import {
  LOCATIONS,
  LOCATION_IDS,
  retrieveAvailability,
  DbAvailability,
  processAvailabilityGrid
} from '../contexts/AvailabilityHelpers';


interface LocationInfo {
  id: string;
  name: string;
  color: string;
  selfColor: string;
}

interface LocationType {
  [key: string]: LocationInfo;
}

interface Appointment {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  client: string;
  type: string;
  notes: string | null;
  location: string;
  locationName?: string; // ADDED THIS LINE
}

const DEFAULT_LOCATIONS: LocationType = {
  planetFitness: {
    id: 'planetFitness',
    name: 'Planet Fitness',
    color: '#9E7DFF',
    selfColor: '#D4C4FF'
  },
  twentyFourHr: {
    id: 'twentyFourHr',
    name: '24 Hr Fitness',
    color: '#4A90E2',
    selfColor: '#B7D9FF'
  },
  providence: {
    id: 'providence',
    name: 'Providence',
    color: '#50C878',
    selfColor: '#A8E6CF'
  }
};

export const TrainerCalendar = () => {
    const { user } = useAuth();
    const router = useRouter();
    const [selectedDate, setSelectedDate] = useState<Date>(new Date(2025, 1, 23));
    const [monthOffset, setMonthOffset] = useState(0);
    const [dimensions, setDimensions] = useState({ height: 900, width: 1600 });
    const [mobileView, setMobileView] = useState(false);
    const [appointments, setAppointments] = useState<Appointment[]>([]);
    const [locations, setLocations] = useState<LocationType>(DEFAULT_LOCATIONS);
    const [isLoading, setIsLoading] = useState(true);
    const timeSlotHeight = 60; 
    const [isEditingAvailability, setIsEditingAvailability] = useState(false);



  // Fetch appointments
  useEffect(() => {
    const fetchAppointments = async () => {
      if (!user) return;

      const startDate = startOfDay(selectedDate);
      const endDate = endOfDay(new Date(selectedDate));
      endDate.setDate(endDate.getDate() + (mobileView ? 1 : 3));

      try {
        const { data, error } = await supabase
          .from('appointments')
          .select(`
            appointment_id,
            calendar_date,
            start_time,
            end_time,
            notes,
            work_location_id,
            work_locations (
              name
            ),
            clients (
              full_name
            )
          `)
          .gte('calendar_date', format(startDate, 'yyyy-MM-dd'))
          .lte('calendar_date', format(endDate, 'yyyy-MM-dd'))
          .eq('status', 'scheduled');

        if (error) {
          console.error('Error fetching appointments:', error);
          return;
        }

        const formattedAppointments: Appointment[] = data.map(apt => ({
          id: apt.appointment_id,
          date: apt.calendar_date,
          startTime: apt.start_time.slice(0, 5),
          endTime: apt.end_time.slice(0, 5),
          client: apt.clients.full_name, // Access first client's name since clients is an array
          type: apt.type,
          notes: apt.notes,
          location: apt.work_location_id,
          locationName: apt.work_locations?.name // Extract location name
        }));

        setAppointments(formattedAppointments);
      } catch (error) {
        console.error('Error in fetchAppointments:', error);
      }
    };

    fetchAppointments();
  }, [user, selectedDate, mobileView]);

  // Window resize effect
  useEffect(() => {
    const updateDimensions = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      setDimensions({ height, width });
      setMobileView(width < 768);
    };

    window.addEventListener('resize', updateDimensions);
    updateDimensions();
    return () => window.removeEventListener('resize', updateDimensions);
  }, []);

  useEffect(() => {
    const fetchLocations = async () => {
      const { data, error } = await supabase
        .from('work_locations')
        .select('name');
      
      if (error) {
        console.error('Error fetching locations:', error);
        return;
      }
  
      const fetchedLocations: LocationType = {};
      data.forEach(location => {
        const defaultLocation = Object.values(DEFAULT_LOCATIONS).find(loc => loc.name === location.name);
        if (defaultLocation) {
          fetchedLocations[location.name] = {
            ...defaultLocation,
            id: location.name
          };
        }
      });
  
      setLocations(fetchedLocations);
    };
  
    fetchLocations();
  }, []);
  

  // Helper functions
  const displayDays = Array.from({ length: mobileView ? 1 : 3 }, (_, i) => {
    const date = new Date(selectedDate);
    date.setDate(selectedDate.getDate() + i);
    return date;
  });

  const generateMonthCalendar = (baseDate: Date) => {
    const firstDay = new Date(baseDate.getFullYear(), baseDate.getMonth(), 1);
    const lastDay = new Date(baseDate.getFullYear(), baseDate.getMonth() + 1, 0);
    const startOffset = firstDay.getDay();
    const totalDays = lastDay.getDate();

    return Array.from({ length: 42 }, (_, i) => {
      const dayNumber = i - startOffset + 1;
      if (dayNumber < 1 || dayNumber > totalDays) {
        return null;
      }
      return new Date(baseDate.getFullYear(), baseDate.getMonth(), dayNumber);
    });
  };

  const navigateDays = (direction: 'prev' | 'next') => {
    const newDate = new Date(selectedDate);
    const daysToAdd = direction === 'next' ? (mobileView ? 1 : 3) : (mobileView ? -1 : -3);
    newDate.setDate(selectedDate.getDate() + daysToAdd);
    setSelectedDate(newDate);
  };

  const navigateMonths = (direction: 'up' | 'down') => {
    setMonthOffset(prev => direction === 'up' ? prev - 1 : prev + 1);
  };

  const getAppointmentsForTimeSlot = (date: Date, timeSlot: string) => {
    const dateStr = format(date, 'yyyy-MM-dd');
    return appointments.filter(apt => {
      const aptTime = parse(apt.startTime, 'HH:mm', new Date());
      const slotTime = parse(timeSlot, 'HH:mm', new Date());
      return apt.date === dateStr && format(aptTime, 'HH:mm') === format(slotTime, 'HH:mm');
    });
  };

  const calculateAppointmentHeight = (startTime: string, endTime: string) => {
    const start = parse(startTime, 'HH:mm', new Date());
    const end = parse(endTime, 'HH:mm', new Date());
    const diffInMinutes = (end.getTime() - start.getTime()) / (1000 * 60);
    return Math.ceil((diffInMinutes / 30) * timeSlotHeight);
  };

  const futureMonths = Array.from({ length: 3 }, (_, i) => {
    const date = new Date(selectedDate);
    date.setMonth(selectedDate.getMonth() + i + monthOffset);
    return date;
  });

  const timeSlots = Array.from({ length: 32 }, (_, i) => {
    const hour = Math.floor(i / 2) + 6;
    const minutes = i % 2 === 0 ? '00' : '30';
    return {
      time: `${hour.toString().padStart(2, '0')}:${minutes}`,
      label: format(parse(`${hour}:${minutes}`, 'HH:mm', new Date()), 'h:mm a')
    };
  });

  // Default color when location not found
  const defaultLocationColor = '#808080';

  const getLocationColor = (locationName: string): string => {
    const location = Object.values(DEFAULT_LOCATIONS).find(loc => loc.name === locationName);
    return location ? location.color : defaultLocationColor;
  };

  const handleEditAvailability = async () => {
    if (!user) return;

    try {
      // Calculate start and end dates for the week
      const startDate = format(startOfDay(selectedDate), 'yyyy-MM-dd');
      const endDate = format(endOfDay(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate() + 6)), 'yyyy-MM-dd');

      // Retrieve existing availability
      const existingAvailability = await retrieveAvailability(
        supabase, 
        user.id, 
        startDate, 
        endDate
      );

      // Prepare week days for the grid
      const weekDays = Array.from({ length: 7 }, (_, i) => {
        const date = new Date(selectedDate);
        date.setDate(selectedDate.getDate() + i);
        return {
          date: date.getDate(),
          month: new Intl.DateTimeFormat('en-US', { month: 'short' }).format(date)
        };
      });

      // Optionally, store retrieved availability in state or pass to availability page
      localStorage.setItem('existingAvailability', JSON.stringify(existingAvailability));
      localStorage.setItem('availabilityWeekDays', JSON.stringify(weekDays));

      // Navigate to availability page
      router.push('/availability');
    } catch (error) {
      console.error('Error editing availability:', error);
      // Handle error (e.g., show toast notification)
    }
  };

  

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-gray-50">
      {/* Header */}
      <div className="flex-none flex flex-col p-3 bg-white border-b">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="h-5 w-5" style={{ color: LOCATIONS.planetFitness.color }} />
            <h1 className="text-lg font-semibold">Schedule</h1>
          </div>
          <button 
            onClick={handleEditAvailability}
            className="px-4 py-2 rounded-lg text-white"
            style={{ backgroundColor: LOCATIONS.planetFitness.color }}
          >
            Edit Availability
          </button>
        </div>
      </div>

      {/* Main content */}
      <div className={`flex ${mobileView ? 'flex-col' : 'flex-row'} flex-1 overflow-hidden`}>
        {/* Calendar section */}
        <div className="flex-1 flex flex-col min-h-0 relative">
            {/* Location headers */}
            <div className="flex-none border-b bg-white p-2 gap-2 flex">
            {Object.entries(locations).map(([key, location]) => (
                <div
                key={key}
                className="flex-1 p-2 rounded-lg bg-opacity-10"
                style={{ backgroundColor: `${location.color}15` }}
                >
                <div className="text-sm font-medium" style={{ color: location.color }}>
                    {location.name}
                </div>
                </div>
            ))}
          </div>... {/* Day headers with navigation */}
          <div className="flex-none bg-white border-b sticky top-0 z-10">
            <div className="flex items-center">
              <button
                onClick={() => navigateDays('prev')}
                className="flex-none px-2 py-4 hover:bg-gray-100"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>

              <div
                className="flex-1 grid"
                style={{
                  gridTemplateColumns: `repeat(${mobileView ? 1 : 3}, 1fr)`
                }}
              >
                {displayDays.map((day, i) => (
                  <div key={i} className="p-2 text-center border-r last:border-r-0">
                    <div className="text-sm font-medium">{format(day, 'EEE')}</div>
                    <div className="text-xs text-gray-500">{format(day, 'MMM d')}</div>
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
          <div className="flex-1 overflow-y-auto">
            <div className="flex min-h-full">
              {/* Time labels */}
              <div className="flex-none w-20 bg-white border-r sticky left-0 z-10">
                {timeSlots.map((slot, i) => (
                  <div
                    key={i}
                    className="border-b flex items-center justify-end pr-2"
                    style={{ height: `${timeSlotHeight}px` }}
                  >
                    <span className="text-xs text-gray-500">{slot.label}</span>
                  </div>
                ))}
              </div>

              {/* Appointments grid */}
              <div className="flex-1">
                <div
                  className="grid"
                  style={{
                    gridTemplateColumns: `repeat(${mobileView ? 1 : 3}, 1fr)`
                  }}
                >
                  {displayDays.map((day, dayIndex) => (
                    <div key={dayIndex} className="border-r last:border-r-0">
                      {timeSlots.map((slot, i) => {
                        const dayAppointments = getAppointmentsForTimeSlot(day, slot.time);

                        return (
                          <div
                            key={i}
                            className="border-b relative"
                            style={{ height: `${timeSlotHeight}px` }}
                          >
                            {dayAppointments.map((appointment) => {
                            const locationColor = getLocationColor(appointment.locationName || '');
                            
                            return (
                                <div
                                key={appointment.id}
                                className="absolute inset-x-1 rounded-lg p-2 text-white"
                                style={{
                                    backgroundColor: locationColor,
                                    top: '0',
                                    height: `${calculateAppointmentHeight(appointment.startTime, appointment.endTime)}px`,
                                    zIndex: 10
                                }}
                                >
                                <div className="text-sm font-semibold truncate">
                                    {appointment.client}
                                </div>
                                <div className="text-xs truncate">
                                    {appointment.locationName}
                                </div>
                                <div className="text-xs opacity-75 truncate">
                                    {appointment.notes}
                                </div>
                                <div className="text-xs mt-1 opacity-75">
                                    {format(parse(appointment.startTime, 'HH:mm', new Date()), 'h:mm a')} -
                                    {format(parse(appointment.endTime, 'HH:mm', new Date()), 'h:mm a')}
                                </div>
                                </div>
                            );
                            })}

                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Month view - Conditional rendering based on viewport */}
        {mobileView ? (
          <div className="flex-none border-t bg-white">
            <Card className="m-4">
              <CardHeader className="py-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base" style={{ color: DEFAULT_LOCATIONS.planetFitness.color }}>
                    {format(selectedDate, 'MMMM yyyy')}
                  </CardTitle>
                  <div className="flex">
                    <button onClick={() => navigateMonths('up')} className="p-1">
                      <ChevronUp className="h-4 w-4" />
                    </button>
                    <button onClick={() => navigateMonths('down')} className="p-1">
                      <ChevronDown className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-2">
                <div className="grid grid-cols-7 gap-1 text-center">
                  {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(day => (
                    <div key={day} className="text-xs text-gray-500">{day}</div>
                  ))}
                  {generateMonthCalendar(selectedDate).map((date, index) => (
                    <div
                      key={index}
                      className={`text-xs p-1 rounded-full ${
                        date ? 'hover:bg-gray-100 cursor-pointer' : ''
                      } ${
                        date && format(date, 'yyyy-MM-dd') === format(selectedDate, 'yyyy-MM-dd')
                          ? 'bg-purple-100 text-purple-600'
                          : ''
                      }`}
                      onClick={() => date && setSelectedDate(date)}
                    >
                      {date ? format(date, 'd') : ''}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        ) : (
          <div className="hidden md:flex flex-col w-64 border-l bg-white overflow-y-auto">
            <div className="flex items-center justify-center gap-2 p-2 border-b">
              <button onClick={() => navigateMonths('up')} className="p-1 hover:bg-gray-100 rounded">
                <ChevronUp className="h-4 w-4" />
              </button>
              <button onClick={() => navigateMonths('down')} className="p-1 hover:bg-gray-100 rounded">
                <ChevronDown className="h-4 w-4" />
              </button>
            </div>
            {futureMonths.map((month, i) => (
              <Card key={i} className="m-4">
                <CardHeader className="py-2">
                  <CardTitle className="text-base" style={{ color: DEFAULT_LOCATIONS.planetFitness.color }}>
                    {format(month, 'MMMM yyyy')}
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-2">
                  <div className="grid grid-cols-7 gap-1 text-center">
                    {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(day => (
                      <div key={day} className="text-xs text-gray-500">{day}</div>
                    ))}
                    {generateMonthCalendar(month).map((date, index) => (
                      <div
                        key={index}
                        className={`text-xs p-1 rounded-full ${
                          date ? 'hover:bg-gray-100 cursor-pointer' : ''
                        } ${
                          date && format(date, 'yyyy-MM-dd') === format(selectedDate, 'yyyy-MM-dd')
                            ? 'bg-purple-100 text-purple-600'
                          : ''
                        }`}
                        onClick={() => setSelectedDate(date || selectedDate)}
                      >
                        {date ? format(date, 'd') : ''}
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};


export default TrainerCalendar;