export interface CaptureMessage {
  action: 'captureTab' | 'recaptureTab' | 'captureViewport';
}

export interface InitFluidMessage {
  action: 'initFluid';
  imageDataUrl?: string;
}

export interface FluidSettings {
  quality: 'low' | 'medium' | 'high';
  brushStrength: number;
  brushSize: number;
  dyePersistence: number;
}

export type ExtensionMessage = CaptureMessage | InitFluidMessage;
