import { configureStore } from '@reduxjs/toolkit';
import platformReducer from './slices/platformSlice';
import { uiSlice } from './slices/uiSlice';
import { platformPersistenceMiddleware } from './middleware/persistence';

export const store = configureStore({
  reducer: {
    platform: platformReducer,
    ui: uiSlice.reducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: false,
    }).prepend(platformPersistenceMiddleware.middleware),
  devTools: process.env.NODE_ENV !== 'production',
});

export type RootState = ReturnType<typeof store.getState>;

