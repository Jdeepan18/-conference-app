import React, { Suspense, lazy } from 'react';
import type { QrScannerProps } from './QrScanner';

const Scanner = lazy(() => import('./QrScanner').then((m) => ({ default: m.QrScanner })));

/** Loads the camera scanner (and its QR decoder) only when it is first opened. */
export const QrScanner: React.FC<QrScannerProps> = (props) => (
  <Suspense fallback={null}>
    <Scanner {...props} />
  </Suspense>
);
