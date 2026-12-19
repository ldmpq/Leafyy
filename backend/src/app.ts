import express, { Application, NextFunction, Request, Response } from 'express';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from './config/swagger';

import authRoutes from './modules/auth/auth.route';

import vocabularyRoutes from './modules/vocabulary/vocabulary.route';
import topicRoutes from './modules/topic/topic.route';

import deckRoutes from './modules/deck/deck.route';
import srsRoutes from './modules/srs/srs.route';

import translateRoutes from './modules/translate/translate.route';

import dashboardRoutes from './modules/dashboard/dashboard.route';
import libraryRoutes from './modules/library/library.route';

import quizRoutes from './modules/quiz/quiz.route';
import favoriteRoutes from './modules/favorite/favorite.route';

const app: Application = express();

const validationError = {
  status: 400, code: 'VALIDATION_ERROR', message: 'Dữ liệu đầu vào không hợp lệ',
};

app.use(cors({
  origin: 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json());
// Handle refresh JSON parse failures before the global logger can see the request body.
app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  if (
    req.method === 'POST' && /^\/api\/auth\/refresh-token\/?$/i.test(req.path) &&
    err instanceof SyntaxError && 'status' in err && err.status === 400 &&
    'type' in err && err.type === 'entity.parse.failed'
  ) {
    res.status(validationError.status).json({
      success: false,
      code: validationError.code,
      message: validationError.message,
    });
    return;
  }
  next(err);
});
app.use(express.urlencoded({ extended: true }));

// Swagger UI Docs Endpoint
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Health check endpoint
app.get('/health', (req: Request, res: Response) => {
  res.status(200).json({ status: 'OK', message: 'Han Vault API is running smoothly 🚀' });
});

// Auth
app.use('/api/auth', authRoutes);

// Vocabularies & Topics
app.use('/api/vocabularies', vocabularyRoutes);
app.use('/api/topics', topicRoutes);

// Decks & SRS
app.use('/api/decks', deckRoutes);
app.use('/api/srs', srsRoutes);

//Translate
app.use('/api/translate', translateRoutes);

// Dashboard & Library
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/library', libraryRoutes);

// Quizzes & Favorites
app.use('/api/quizzes', quizRoutes);
app.use('/api/favorites', favoriteRoutes);

// Global error handling middleware
const internalError = {
  status: 500, code: 'INTERNAL_SERVER_ERROR', message: 'Đã xảy ra lỗi hệ thống.',
};

function publicError(err: unknown, req: Request) {
  if (!(err instanceof Error) || !('status' in err)) return internalError;

  // Express router rejects malformed percent-encoded path parameters.
  if (err instanceof URIError && err.status === 400) return validationError;

  // body-parser and static file errors carry matching HTTP metadata.
  if (!('statusCode' in err) || err.statusCode !== err.status ||
      !('expose' in err) || err.expose !== true) return internalError;

  if (err.status === 412 || err.status === 416) {
    if (!/^\/api-docs\//i.test(req.path)) return internalError;
    return err.status === 412
      ? { status: 412, code: undefined, message: 'Điều kiện yêu cầu không được đáp ứng.' }
      : { status: 416, code: undefined, message: 'Phạm vi yêu cầu không hợp lệ.' };
  }

  const type = 'type' in err ? err.type : undefined;
  if (err.status === 400 && (
    type === 'entity.parse.failed' || type === 'querystring.parse.rangeError' ||
    type === 'request.aborted' || type === 'request.size.invalid' ||
    ('code' in err && (err.code === 'Z_DATA_ERROR' || err.code === 'Z_BUF_ERROR'))
  )) return validationError;

  if (err.status === 413 && (type === 'entity.too.large' || type === 'parameters.too.many')) {
    return { status: 413, code: 'PAYLOAD_TOO_LARGE', message: 'Dữ liệu gửi lên quá lớn.' };
  }
  if (err.status === 415 && (type === 'encoding.unsupported' || type === 'charset.unsupported')) {
    return { status: 415, code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Định dạng dữ liệu không được hỗ trợ.' };
  }
  return internalError;
}

app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  const { status, code, message } = publicError(err, req);
  const category = code ?? 'STATIC_REQUEST_ERROR';
  console.error({ event: 'request_error', status, category });

  if (res.headersSent) {
    // Express finalhandler can log the forwarded error before closing the socket.
    next(category);
    return;
  }
  res.status(status).json({ success: false, code, message });
});

export default app;