import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';

describe('Dual build modes (VITE_APP_MODE)', () => {
  beforeEach(() => {
    cleanup();
    window.localStorage.clear();
    window.location.hash = '';
    vi.resetModules();
    vi.unstubAllEnvs();
  });

  it('locks user mode to the clean Attendee Sign-In even when #/test or #/organiser is visited', async () => {
    vi.stubEnv('VITE_APP_MODE', 'user');
    window.location.hash = '#/test';
    const { App } = await import('./App');
    render(<App />);

    expect(screen.getByText(/Sign in & set up profile/i)).toBeInTheDocument();
    expect(screen.queryByText(/Testing Launcher/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Testing Mode/i)).not.toBeInTheDocument();

    cleanup();
    window.location.hash = '#/organiser';
    render(<App />);
    expect(screen.getByText(/Sign in & set up profile/i)).toBeInTheDocument();
    expect(screen.queryByText(/Organiser Studio/i)).not.toBeInTheDocument();
  });

  it('opens dev mode straight onto the Testing Launcher with all role and portal options', async () => {
    vi.stubEnv('VITE_APP_MODE', 'dev');
    window.location.hash = '';
    const { App } = await import('./App');
    render(<App />);

    expect(screen.getByText(/Testing Launcher/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Preview account/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Open Attendee App/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Open Organiser Studio \(App Mode\)/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Open Organiser Studio \(Desktop\)/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Open Admin Console/i })).toBeInTheDocument();
  });
});
