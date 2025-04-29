/**
 * Parse an ICS file content and extract relevant event information
 * @param {string} icsContent - The content of the ICS file
 * @returns {Object} Parsed event data
 */
export const parseICSFile = (icsContent) => {
  try {
    // Basic object to store the parsed data
    const eventData = {
      summary: '',
      description: '',
      location: '',
      start: null,
      end: null,
      organizer: '',
      attendees: [],
      status: '',
      additionalProperties: {}
    };

    // Extract event fields using regex
    const getSingleValue = (content, field) => {
      const regex = new RegExp(`${field}(?:;[^:]*)?:([^\\r\\n]+)`, 'i');
      const match = content.match(regex);
      return match ? match[1].trim() : null;
    };

    // Get multi-line description
    const getDescription = (content) => {
      const regex = /DESCRIPTION(?:;[^:]*)?:([\s\S]*?)(?:(?:\r\n|\n)(?:[A-Z]|END))/i;
      const match = content.match(regex);
      if (!match) return null;
      
      // Process the multi-line content
      return match[1]
        .replace(/\\n/g, '\n')  // Convert \n to actual newlines
        .replace(/\r\n\s/g, '') // Remove folded lines
        .trim();
    };

    // Extract date-time values
    const getDateTime = (content, field) => {
      const regex = new RegExp(`${field};TZID=([^:]+):([^\\r\\n]+)`, 'i');
      const match = content.match(regex);
      
      if (!match) {
        // Try alternate format without TZID
        const simpleRegex = new RegExp(`${field}:([^\\r\\n]+)`, 'i');
        const simpleMatch = content.match(simpleRegex);
        if (!simpleMatch) return null;
        
        return {
          value: simpleMatch[1],
          timezone: null
        };
      }
      
      return {
        timezone: match[1],
        value: match[2]
      };
    };

    // Parse date string to JS Date
    const parseICSDateTime = (dateTimeObj) => {
      if (!dateTimeObj) return null;
      
      const { value, timezone } = dateTimeObj;
      
      // Handle yyyyMMddTHHmmss format
      if (value.includes('T')) {
        const year = parseInt(value.substr(0, 4));
        const month = parseInt(value.substr(4, 2)) - 1; // JS months are 0-indexed
        const day = parseInt(value.substr(6, 2));
        const hour = parseInt(value.substr(9, 2));
        const minute = parseInt(value.substr(11, 2));
        const second = value.length >= 15 ? parseInt(value.substr(13, 2)) : 0;
        
        // Create date with timezone info if available
        const date = new Date(Date.UTC(year, month, day, hour, minute, second));
        
        // Add timezone info
        if (timezone) {
          date.icsTimezone = timezone;
        }
        
        return date;
      }
      
      return null;
    };

    // Extract custom X- properties
    const getCustomProperties = (content) => {
      const customProps = {};
      const regex = /X-([^:;]+)(?:;[^:]*)?:([^\r\n]+)/gi;
      let match;
      
      while ((match = regex.exec(content)) !== null) {
        const key = match[1].trim();
        const value = match[2].trim();
        customProps[key] = value;
      }
      
      return customProps;
    };

    // Only process if we find an event
    if (icsContent.includes('BEGIN:VEVENT')) {
      const eventContent = icsContent.substring(
        icsContent.indexOf('BEGIN:VEVENT'),
        icsContent.indexOf('END:VEVENT') + 10
      );

      // Extract basic event details
      eventData.summary = getSingleValue(eventContent, 'SUMMARY') || '';
      eventData.location = getSingleValue(eventContent, 'LOCATION') || '';
      eventData.status = getSingleValue(eventContent, 'STATUS') || '';
      eventData.uid = getSingleValue(eventContent, 'UID') || '';
      
      // Get formatted description
      eventData.description = getDescription(eventContent) || '';
      
      // Get dates
      const startDateTime = getDateTime(eventContent, 'DTSTART');
      const endDateTime = getDateTime(eventContent, 'DTEND');
      
      eventData.start = parseICSDateTime(startDateTime);
      eventData.end = parseICSDateTime(endDateTime);
      
      // Process organizer
      const organizerRaw = getSingleValue(eventContent, 'ORGANIZER');
      if (organizerRaw) {
        const cnMatch = organizerRaw.match(/CN=([^:]+):/);
        const emailMatch = organizerRaw.match(/mailto:([^:]+)$/);
        
        eventData.organizer = {
          name: cnMatch ? cnMatch[1] : null,
          email: emailMatch ? emailMatch[1] : null,
          raw: organizerRaw
        };
      }
      
      // Process attendees (simplified)
      const attendeeRegex = /ATTENDEE[^:]*:([^\r\n]+)/gi;
      let attendeeMatch;
      while ((attendeeMatch = attendeeRegex.exec(eventContent)) !== null) {
        const raw = attendeeMatch[1];
        const cnMatch = raw.match(/CN=([^:;]+)/);
        const emailMatch = raw.match(/mailto:([^:;]+)$/);
        
        eventData.attendees.push({
          name: cnMatch ? cnMatch[1] : null,
          email: emailMatch ? emailMatch[1] : null,
          raw
        });
      }
      
      // Get all custom X- properties
      eventData.additionalProperties = getCustomProperties(eventContent);
    }

    return eventData;
  } catch (error) {
    console.error('Error parsing ICS file:', error);
    return null;
  }
};

/**
 * Format date for display
 * @param {Date} date - JavaScript Date object
 * @returns {string} Formatted date string 
 */
export const formatEventDate = (date) => {
  if (!date) return 'N/A';
  
  // Format as DD/MM/YYYY to match the application's date format
  const day = date.getDate().toString().padStart(2, '0');
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const year = date.getFullYear();
  
  return `${day}/${month}/${year}`;
};

/**
 * Format time for display
 * @param {Date} date - JavaScript Date object
 * @returns {string} Formatted time string
 */
export const formatEventTime = (date) => {
  if (!date) return 'N/A';
  
  let hours = date.getHours();
  const minutes = date.getMinutes().toString().padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  
  hours = hours % 12;
  hours = hours ? hours : 12; // Convert 0 to 12
  
  return `${hours}:${minutes} ${ampm}`;
};

/**
 * Extract structured data from an event description
 * @param {string} description - Event description text
 * @returns {Object} Structured data from description
 */
export const parseEventDescription = (description) => {
  if (!description) return {};
  
  const result = {
    accessCode: null,
    wifi: {
      network: null,
      password: null
    },
    contactPerson: null,
    parkingSpace: null,
    checkIn: null,
    checkOut: null,
    apartmentNumber: null
  };
  
  // Extract check-in time
  const checkInMatch = description.match(/check-in on ([^(]+?) from ([0-9:]+\s*[AaPp][Mm])/i);
  if (checkInMatch) {
    result.checkIn = {
      date: checkInMatch[1].trim(),
      time: checkInMatch[2].trim()
    };
  }
  
  // Extract check-out time
  const checkOutMatch = description.match(/check-out is scheduled for ([^(]+?) by ([0-9:]+\s*[AaPp][Mm])/i);
  if (checkOutMatch) {
    result.checkOut = {
      date: checkOutMatch[1].trim(),
      time: checkOutMatch[2].trim()
    };
  }
  
  // Extract apartment number
  const aptMatch = description.match(/apartment #(\d+)/i);
  if (aptMatch) {
    result.apartmentNumber = aptMatch[1];
  }
  
  // Extract access code
  const accessMatch = description.match(/Access code for main entrance:\s*(\d+)/i);
  if (accessMatch) {
    result.accessCode = accessMatch[1];
  }
  
  // Extract WiFi details
  const wifiNetworkMatch = description.match(/WiFi network:\s*([^|]+)/i);
  const wifiPasswordMatch = description.match(/Password:\s*([^\n]+)/i);
  
  if (wifiNetworkMatch) {
    result.wifi.network = wifiNetworkMatch[1].trim();
  }
  
  if (wifiPasswordMatch) {
    result.wifi.password = wifiPasswordMatch[1].trim();
  }
  
  // Extract contact person
  const contactMatch = description.match(/contact:\s*([^(]+)\s*\(([^)]+)\)/i);
  if (contactMatch) {
    result.contactPerson = {
      name: contactMatch[1].trim(),
      phone: contactMatch[2].trim()
    };
  }
  
  // Extract parking space
  const parkingMatch = description.match(/Parking space:\s*#(\d+)/i);
  if (parkingMatch) {
    result.parkingSpace = parkingMatch[1];
  }
  
  return result;
};