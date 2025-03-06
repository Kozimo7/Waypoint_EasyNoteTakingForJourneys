export const validateEmail = (email) => {
    // email must have a string of characters followed by an @ symbol, 
    // followed by another string of characters, followed by a dot, and then another string of characters
    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return regex.test(email);
    }