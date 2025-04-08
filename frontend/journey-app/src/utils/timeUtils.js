export const isWithinBusinessHours = (timeString) => {
    try {
      // Extract hours and minutes from format like "9:00 AM" or "6:30 PM"
      const match = timeString.match(/(\d+):(\d+)\s*(AM|PM)/i);
      if (!match) return true; // If format doesn't match, default to open
      
      let hours = parseInt(match[1]);
      const minutes = parseInt(match[2]);
      const period = match[3].toUpperCase();
      
      // Convert to 24-hour format
      if (period === "PM" && hours < 12) {
        hours += 12;
      } else if (period === "AM" && hours === 12) {
        hours = 0;
      }
      
      // Create a Date object for comparison (date part doesn't matter)
      const timeToCheck = new Date();
      timeToCheck.setHours(hours, minutes, 0, 0);
      
      // Create Date objects for 8:00 AM and 9:00 PM
      const openTime = new Date();
      openTime.setHours(8, 0, 0, 0);
      
      const closeTime = new Date();
      closeTime.setHours(21, 0, 0, 0);
      
      // Check if time is within business hours
      return timeToCheck >= openTime && timeToCheck <= closeTime;
    } catch (e) {
      console.error("Error parsing time:", e);
      return true; // Default to open if there's an error
    }
  };