export const validateEmail = (email) => {
    // email must have a string of characters followed by an @ symbol, 
    // followed by another string of characters, followed by a dot, and then another string of characters
    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return regex.test(email);
    }

export const getInitials = (name) => {
    if (!name) return "";

    const words = name.split(" ");
    let initials = "";
    for (let i = 0; i < Math.min(words.length, 2); i++) {
        initials += words[i][0];
    }

    return initials.toUpperCase();
}