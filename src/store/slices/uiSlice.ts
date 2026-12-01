import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface UiSliceState {
  toastMessage: string | null;
}

export const uiSlice = createSlice({
  name: 'ui',
  initialState: { toastMessage: null } as UiSliceState,
  reducers: {
    showToast: (state, action: PayloadAction<string>) => {
      state.toastMessage = action.payload;
    },
    hideToast: (state) => {
      state.toastMessage = null;
    },
  },
});

export const uiActions = uiSlice.actions;
