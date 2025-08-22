import { Request, Response, NextFunction } from 'express'
import { ZodSchema, ZodError } from 'zod'

export const validateBody = (schema: ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      schema.parse(req.body)
      next()
    } catch (error) {
      if (error instanceof ZodError) {
        const errors = error.errors.map(err => ({
          path: err.path.join('.'),
          message: err.message,
        }))
        console.log(req.body)
        return res.status(400).json({
          error: 'Validation failed',
          details: errors,
        })
      }
      
      return res.status(400).json({
        error: 'Invalid request body',
      })
    }
  }
}

export const validateQuery = (schema: ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      schema.parse(req.query)
      next()
    } catch (error) {
      if (error instanceof ZodError) {
        const errors = error.errors.map(err => ({
          path: err.path.join('.'),
          message: err.message,
        }))
        
        return res.status(400).json({
          error: 'Query validation failed',
          details: errors,
        })
      }
      
      return res.status(400).json({
        error: 'Invalid query parameters',
      })
    }
  }
}

export const validateParams = (schema: ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      schema.parse(req.params)
      next()
    } catch (error) {
      if (error instanceof ZodError) {
        const errors = error.errors.map(err => ({
          path: err.path.join('.'),
          message: err.message,
        }))
        
        return res.status(400).json({
          error: 'Parameter validation failed',
          details: errors,
        })
      }
      
      return res.status(400).json({
        error: 'Invalid URL parameters',
      })
    }
  }
}