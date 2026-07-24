import { ulid } from 'ulid';

/** Generate a ULID for use as a primary key (CHAR(26)). */
export const generateId = () => ulid();
