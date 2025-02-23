require('dotenv').config();
const express = require('express');
const twilio = require('twilio');
const { createClient } = require('@supabase/supabase-js');
const VoiceResponse = twilio.twiml.VoiceResponse;
const moment = require('moment');
const Anthropic = require('@anthropic-ai/sdk');
const axios = require('axios');

// Initialize Express
const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Initialize Supabase
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_KEY
);

// Initialize Anthropic
const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

// ElevenLabs voice IDs
const VOICE_IDS = {
  PRIMARY: "Fahco4VZzobUeiPqni1S",
  BACKUP: "a1TnjruAs5jTzdrjL8Vd"
};

// Parse appointment details using Anthropic
async function parseAppointmentDetails(transcriptionText) {
    try {
      console.log('Parsing appointment details with Anthropic...');
      const completion = await anthropic.messages.create({
        model: "claude-3-5-sonnet-20241022",
        max_tokens: 1024,
        temperature: 0.1,
        messages: [
          {
            role: "user",
            content: `Extract appointment details and name from this text. Return only a JSON object with no additional text:
            
  Text: "${transcriptionText}"
  
  Required JSON format:
  {
    "calendar_date": "YYYY-MM-DD",  // Use tomorrow if no date given
    "start_time": "HH:mm",          // 24-hour format
    "end_time": "HH:mm",           // Default to start_time + 1 hour
    "type": "back treatment",      // Default if not specified
    "client_name": "string"        // Name of the client
  }`
          }
        ]
      });
  
      console.log('Raw Anthropic response:', completion);
      let parsedData;
      
      try {
        // First try to parse the response directly
        parsedData = JSON.parse(completion.content);
      } catch (parseError) {
        // If direct parsing fails, try to clean the response
        const jsonMatch = completion.content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          parsedData = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error('Could not extract JSON from response');
        }
      }
      
      console.log('Parsed initial data:', parsedData);
      
      const today = moment();
      const tomorrow = moment().add(1, 'day');
      
      // Validate and fix the data
      if (!moment(parsedData.calendar_date, 'YYYY-MM-DD').isValid()) {
        parsedData.calendar_date = tomorrow.format('YYYY-MM-DD');
      }
      
      if (!parsedData.start_time || parsedData.start_time === 'unknown') {
        throw new Error('Start time is required');
      }
      
      // Convert 12-hour format to 24-hour format if needed
      if (/^\d{1,2}:\d{2}\s?[AaPp][Mm]$/.test(parsedData.start_time)) {
        parsedData.start_time = moment(parsedData.start_time, 'hh:mm A').format('HH:mm');
      }
      
      if (!parsedData.end_time || parsedData.end_time === 'unknown') {
        const startMoment = moment(parsedData.start_time, 'HH:mm');
        parsedData.end_time = startMoment.add(1, 'hour').format('HH:mm');
      }
      
      const appointmentDateTime = moment(`${parsedData.calendar_date} ${parsedData.start_time}`);
      if (appointmentDateTime.isBefore(today)) {
        parsedData.calendar_date = tomorrow.format('YYYY-MM-DD');
      }
      
      if (!parsedData.type || parsedData.type === 'unknown') {
        parsedData.type = 'back treatment';
      }
      
      if (!parsedData.client_name || parsedData.client_name === 'unknown') {
        parsedData.client_name = 'New Client';
      }
  
      console.log('Final parsed data:', parsedData);
      return parsedData;
    } catch (error) {
      console.error('Error in parseAppointmentDetails:', error);
      // Return default values if parsing fails
      const tomorrow = moment().add(1, 'day');
      return {
        calendar_date: tomorrow.format('YYYY-MM-DD'),
        start_time: '12:00',
        end_time: '13:00',
        type: 'back treatment',
        client_name: 'New Client'
      };
    }
  }

// Voice handler
app.post('/voice', async (req, res) => {
  console.log('Received voice call');
  try {
    const twiml = new VoiceResponse();
    
    // Use ElevenLabs voice
    const response = await axios({
      method: 'post',
      url: `https://api.elevenlabs.io/v1/text-to-speech/${VOICE_IDS.PRIMARY}/stream`,
      headers: {
        'xi-api-key': process.env.ELEVENLABS_API_KEY,
        'Content-Type': 'application/json'
      },
      data: {
        text: 'Please state your name and appointment details.',
        model_id: 'eleven_multilingual_v2',
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.5
        }
      }
    });

    twiml.say({ voice: 'alice' }, response.data);
    
    twiml.record({
      action: '/handle-recording',
      maxLength: 10,
      timeout: 1.5,
      playBeep: true,
      transcribe: true,
      transcribeCallback: '/handle-transcription'
    });

    res.type('text/xml');
    res.send(twiml.toString());
  } catch (error) {
    console.error('Error in voice handler:', error);
    // Fallback to Twilio's default voice
    const twiml = new VoiceResponse();
    twiml.say('Please state your name and appointment details.');
    twiml.record({
      action: '/handle-recording',
      maxLength: 10,
      timeout: 1.5,
      playBeep: true,
      transcribe: true,
      transcribeCallback: '/handle-transcription'
    });
    res.type('text/xml');
    res.send(twiml.toString());
  }
});

// Handle recording completion
app.post('/handle-recording', async (req, res) => {
  console.log('Recording completed');
  console.log('Recording data:', req.body);
  
  const twiml = new VoiceResponse();
  
  try {
    const response = await axios({
      method: 'post',
      url: `https://api.elevenlabs.io/v1/text-to-speech/${VOICE_IDS.PRIMARY}/stream`,
      headers: {
        'xi-api-key': process.env.ELEVENLABS_API_KEY,
        'Content-Type': 'application/json'
      },
      data: {
        text: 'Thank you, I will process your appointment request.',
        model_id: 'eleven_multilingual_v2',
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.5
        }
      }
    });

    twiml.say({ voice: 'alice' }, response.data);
  } catch (error) {
    console.error('ElevenLabs error, falling back to Twilio TTS:', error);
    twiml.say('Thank you, I will process your appointment request.');
  }
  
  res.type('text/xml');
  res.send(twiml.toString());
});

// Handle transcription
app.post('/handle-transcription', async (req, res) => {
  console.log('Received transcription callback');
  console.log('Transcription text:', req.body.TranscriptionText);
  console.log('Phone number:', req.body.From);

  if (!req.body.TranscriptionText || req.body.TranscriptionText.trim() === '') {
    console.error('Empty transcription received');
    return res.sendStatus(400);
  }

  try {
    // First get or create client
    const { data: client, error: clientError } = await supabase
      .from('clients')
      .select('*')
      .eq('phone_number', req.body.From)
      .single();

    if (clientError && clientError.code !== 'PGRST116') {
      console.error('Error fetching client:', clientError);
      return res.sendStatus(500);
    }

    let clientId;
    if (!client) {
      // Create new client if doesn't exist
      const { data: newClient, error: createError } = await supabase
        .from('clients')
        .insert([{
          phone_number: req.body.From,
          pin_hash: '1234',
          full_name: 'New Client',
          is_active: true
        }])
        .select()
        .single();

      if (createError) {
        console.error('Error creating client:', createError);
        return res.sendStatus(500);
      }
      clientId = newClient.client_id;
    } else {
      clientId = client.client_id;
    }

    // Parse appointment details
    const parsedDetails = await parseAppointmentDetails(req.body.TranscriptionText);
    console.log('Parsed appointment details:', parsedDetails);

    // Create the appointment
    const appointment = await createAppointment(clientId, parsedDetails);
    console.log('Created appointment:', appointment);

    // Send confirmation SMS
    const twilioClient = require('twilio')(
      process.env.TWILIO_ACCOUNT_SID,
      process.env.TWILIO_AUTH_TOKEN
    );

    await twilioClient.messages.create({
      body: `Your ${parsedDetails.type} appointment has been scheduled for ${parsedDetails.calendar_date} at ${parsedDetails.start_time}.`,
      from: process.env.TWILIO_PHONE_NUMBER,
      to: req.body.From
    });

    res.sendStatus(200);
  } catch (error) {
    console.error('Error processing transcription:', error);
    res.sendStatus(500);
  }
});

// Create appointment function
async function createAppointment(clientId, appointmentDetails) {
  try {
    // Update client name if provided
    if (appointmentDetails.client_name) {
      await supabase
        .from('clients')
        .update({ full_name: appointmentDetails.client_name })
        .eq('client_id', clientId);
    }

    const appointmentData = {
      owner_id: process.env.DEFAULT_OWNER_ID,
      client_id: clientId,
      work_location_id: process.env.DEFAULT_LOCATION_ID,
      calendar_date: appointmentDetails.calendar_date,
      start_time: appointmentDetails.start_time,
      end_time: appointmentDetails.end_time,
      type: appointmentDetails.type,
      status: 'scheduled',
      notes: 'Appointment created via phone call'
    };

    const { data: appointment, error } = await supabase
      .from('appointments')
      .insert([appointmentData])
      .select()
      .single();

    if (error) throw error;
    return appointment;
  } catch (error) {
    console.error('Error in createAppointment:', error);
    throw error;
  }
}

// Start the server
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});