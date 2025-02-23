// utils/appointmentParser.js
const axios = require('axios');
const moment = require('moment');

const GROQ_API_ENDPOINT = 'https://api.groq.com/v1/completions';

async function parseAppointmentDetails(transcriptionText) {
  try {
    const response = await axios.post(GROQ_API_ENDPOINT, {
      model: "mixtral-8x7b-32768",
      messages: [
        {
          role: "system",
          content: "You are a precise parser that extracts appointment information and returns it in the exact JSON format requested."
        },
        {
          role: "user",
          content: `
            Parse this appointment request and extract the following information:
            - Appointment date
            - Start time
            - Body part (which will be used as appointment type)
            
            Text: "${transcriptionText}"
            
            Respond in this exact JSON format:
            {
              "calendar_date": "YYYY-MM-DD",
              "start_time": "HH:mm",
              "type": "extracted body part treatment"
            }
          `
        }
      ],
      temperature: 0.1,
      max_tokens: 500
    }, {
      headers: {
        'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
        'Content-Type': 'application/json'
      }
    });

    const parsedData = JSON.parse(response.data.choices[0].message.content);
    
    // Calculate end_time (1 hour after start_time)
    const startMoment = moment(parsedData.start_time, 'HH:mm');
    const endMoment = startMoment.clone().add(1, 'hour');
    
    return {
      ...parsedData,
      end_time: endMoment.format('HH:mm')
    };
  } catch (error) {
    console.error('Error parsing appointment details:', error);
    throw error;
  }
}