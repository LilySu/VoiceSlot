import React, { useState } from 'react';
import { Calendar } from 'lucide-react';
import { useRouter } from 'next/router';

interface LocationInfo {
  name: string;
  color: string;
  selfColor: string;
}

interface LocationType {
  [key: string]: LocationInfo;
}

interface AvailabilitySlot {
  location: keyof LocationType;
  self: boolean;
}

const WeeklyAvailability = () => {
  const router = useRouter();
  
  const locations: LocationType = {
    planetFitness: {
      name: 'Planet Fitness',
      color: '#9E7DFF',  // Purple
      selfColor: '#D4C4FF', // Pastel Purple
    },
    twentyFourHr: {
      name: '24 Hr Fitness',
      color: '#4A90E2',  // Blue
      selfColor: '#B7D9FF', // Pastel Blue
    },
    providence: {
      name: 'Providence',
      color: '#50C878',  // Emerald Green
      selfColor: '#A8E6CF', // Pastel Green
    }
  };

  const [selectedLocation, setSelectedLocation] = useState<keyof LocationType>('planetFitness');
  const [isSelf, setIsSelf] = useState(false);

  // Calculate visible time slots to prevent scrolling
  const screenHeight = typeof window !== 'undefined' ? window.innerHeight : 900;
  const headerHeight = 180;
  const footerHeight = 80;
  const availableHeight = screenHeight - headerHeight - footerHeight;
  const slotHeight = availableHeight / 33;

  // Generate week dates starting from today
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() + i);
    return {
      day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][date.getDay()],
      shortDay: ['S', 'M', 'T', 'W', 'T', 'F', 'S'][date.getDay()],
      date: date.getDate(),
      month: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][date.getMonth()]
    };
  });

  // Time slots from 6 AM to 10 PM
  const timeSlots = Array.from({ length: 33 }, (_, i) => {
    const hour = Math.floor(i / 2) + 6;
    const minutes = i % 2 === 0 ? '00' : '30';
    const displayHour = hour > 12 ? hour - 12 : hour;
    const period = hour >= 12 ? 'PM' : 'AM';
    return { 
      id: i, 
      time: `${displayHour}:${minutes} ${period}`,
    };
  });

  const [availability, setAvailability] = useState<(AvailabilitySlot | null)[][]>(
    Array(7).fill(null).map(() => Array(timeSlots.length).fill(null))
  );

  const toggleTimeSlot = (dayIndex: number, timeIndex: number) => {
    setAvailability(prev => {
      const newAvailability = [...prev];
      newAvailability[dayIndex] = [...prev[dayIndex]];
      const currentValue = newAvailability[dayIndex][timeIndex];
      const newValue = currentValue === null ? { location: selectedLocation, self: isSelf } :
                      currentValue.location === selectedLocation && currentValue.self === isSelf ? null :
                      { location: selectedLocation, self: isSelf };
      newAvailability[dayIndex][timeIndex] = newValue;
      return newAvailability;
    });
  };

  return (
    <div className="flex flex-col h-screen bg-white">
      {/* Header with Location Selectors */}
      <div className="flex flex-col p-4 bg-white border-b">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Calendar className="h-5 w-5" style={{ color: locations.planetFitness.color }} />
            <h1 className="text-lg font-semibold">Weekly Availability</h1>
          </div>
          <button
            onClick={() => router.push('/dashboard')}
            className="px-4 py-2 rounded-lg bg-gray-100 text-gray-600 hover:bg-gray-200"
          >
            Back to Schedule
          </button>
        </div>

        {/* Location buttons */}
        <div className="flex gap-2 mb-2">
          {Object.entries(locations).map(([key, location]) => (
            <button
              key={key}
              className={`flex-1 py-2 px-3 rounded-full text-sm font-medium transition-all
                ${selectedLocation === key && !isSelf ? 'text-white' : 'text-gray-600'}`}
              style={{
                backgroundColor: selectedLocation === key && !isSelf ? location.color : `${location.color}15`,
                border: `2px solid ${location.color}`
              }}
              onClick={() => {
                setSelectedLocation(key as keyof LocationType);
                setIsSelf(false);
              }}
            >
              {location.name}
            </button>
          ))}
        </div>

        {/* Self buttons */}
        <div className="flex gap-2">
          {Object.entries(locations).map(([key, location]) => (
            <button
              key={`self-${key}`}
              className={`flex-1 py-2 px-3 rounded-full text-sm font-medium transition-all
                ${selectedLocation === key && isSelf ? 'text-gray-700' : 'text-gray-500'}`}
              style={{
                backgroundColor: selectedLocation === key && isSelf ? location.selfColor : `${location.selfColor}15`,
                border: `2px solid ${location.selfColor}`
              }}
              onClick={() => {
                setSelectedLocation(key as keyof LocationType);
                setIsSelf(true);
              }}
            >
              Self
            </button>
          ))}
        </div>
      </div>

      {/* Day Headers */}
      <div className="flex border-b sticky top-0 bg-white z-10">
        <div className="w-20 p-2 text-center border-r bg-gray-50">
          <div className="text-sm font-medium text-gray-500">Time</div>
        </div>
        <div className="flex-1 grid grid-cols-7">
          {weekDays.map((day, i) => (
            <div 
              key={i} 
              className="p-2 text-center border-r last:border-r-0"
            >
              <div className="text-sm font-medium">{day.shortDay}</div>
              <div className="text-xs text-gray-500">{day.date}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Time Grid with calculated height */}
      <div className="flex-1 overflow-hidden">
        {timeSlots.map((slot, timeIndex) => (
          <div key={timeIndex} className="flex" style={{ height: `${slotHeight}px` }}>
            <div className="w-20 flex items-center justify-end pr-2 border-r bg-gray-50">
              <span className="text-xs text-gray-500">{slot.time}</span>
            </div>
            <div className="flex-1 grid grid-cols-7">
              {weekDays.map((_, dayIndex) => {
                const currentValue = availability[dayIndex][timeIndex];
                const color = currentValue 
                  ? (currentValue.self 
                    ? locations[currentValue.location].selfColor 
                    : locations[currentValue.location].color) 
                  : '#e5e7eb';
                
                return (
                  <button
                    key={`${dayIndex}-${timeIndex}`}
                    className={`
                      border-r last:border-r-0 border-b transition-all
                      ${currentValue ? 'border-2' : 'hover:bg-gray-50'}
                    `}
                    style={{
                      borderColor: color,
                      backgroundColor: currentValue ? `${color}15` : ''
                    }}
                    onClick={() => toggleTimeSlot(dayIndex, timeIndex)}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Save Button */}
      <div className="p-4 bg-white border-t">
        <button
          onClick={() => router.push('/dashboard')}
          className="w-full py-3 rounded-full text-white font-medium transition-colors"
          style={{ backgroundColor: locations.planetFitness.color }}
        >
          Save Availability
        </button>
      </div>
    </div>
  );
};

export default WeeklyAvailability;