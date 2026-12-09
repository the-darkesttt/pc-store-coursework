import { ValidationError } from "./errors.js";

export function toPositiveInt(value, name, defaultValue) {
    if (value === undefined) return defaultValue;

    const number = Number(value);
    if (!Number.isInteger(number) || number < 1) {
        throw new ValidationError(`${name} має бути цілим додатним числом`);
    }
    return number;
}
