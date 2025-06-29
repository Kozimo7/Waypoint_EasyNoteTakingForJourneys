export const isWithinBusinessHours = (timeString) => {
    try {
      // Extract hours and minutes from AM/PM format 
      const match = timeString.match(/(\d+):(\d+)\s*(AM|PM)/i);
      if (!match) return true; 
      
      let hours = parseInt(match[1]);
      const minutes = parseInt(match[2]);
      const period = match[3].toUpperCase();
      
      // Convert to 24-hour format
      if (period === "PM" && hours < 12) {
        hours += 12;
      } else if (period === "AM" && hours === 12) {
        hours = 0;
      }
      
      const timeToCheck = new Date();
      timeToCheck.setHours(hours, minutes, 0, 0);
      
      const openTime = new Date();
      openTime.setHours(8, 0, 0, 0);
      
      const closeTime = new Date();
      closeTime.setHours(21, 0, 0, 0);
      
      // Check if time is within business hours
      return timeToCheck >= openTime && timeToCheck <= closeTime;
    } catch (e) {
      console.error("Error parsing time:", e);
      return true; 
    }
  };