import { ZodError } from 'zod';

/**
 * Express middleware that validates req.body, req.query, req.params
 * against provided zod schemas. Parsed values replace originals.
 *
 * @param {{ body?: import('zod').ZodSchema, query?: import('zod').ZodSchema, params?: import('zod').ZodSchema }} schemas
 */
export const validate = (schemas) => (req, _res, next) => {
  try {
    if (schemas.body) req.body = schemas.body.parse(req.body);
    if (schemas.query) req.query = schemas.query.parse(req.query);
    if (schemas.params) req.params = schemas.params.parse(req.params);
    next();
  } catch (err) {
    if (err instanceof ZodError) {
      return next({
        statusCode: 422,
        code: 'validation_error',
        message: 'Validation failed',
        details: err.flatten(),
      });
    }
    next(err);
  }
};
