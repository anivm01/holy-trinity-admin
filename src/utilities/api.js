export const API_URL = process.env.REACT_APP_API_URL || (
    process.env.NODE_ENV === "development"
        ? "http://localhost:8080"
        : "https://ourholytrinitymbc.com/holy-trinity-api"
);

