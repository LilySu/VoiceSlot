// services/appointmentService.js
const DEFAULT_OWNER_ID = process.env.DEFAULT_OWNER_ID;
const DEFAULT_LOCATION_ID = process.env.DEFAULT_LOCATION_ID;

async function createAppointment(supabase, clientId, appointmentDetails) {
  try {
    const { data: appointment, error } = await supabase
      .from('appointments')
      .insert([
        {
          owner_id: DEFAULT_OWNER_ID,
          client_id: clientId,
          work_location_id: DEFAULT_LOCATION_ID,
          calendar_date: appointmentDetails.calendar_date,
          start_time: appointmentDetails.start_time,
          end_time: appointmentDetails.end_time,
          type: appointmentDetails.type,
          status: 'scheduled',
          notes: 'Appointment created via phone call'
        }
      ])
      .select()
      .single();

    if (error) {
      console.error('Error creating appointment:', error);
      throw error;
    }

    return appointment;
  } catch (error) {
    console.error('Error in createAppointment:', error);
    throw error;
  }
}

module.exports = { createAppointment };