import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { App } from './App';

const openAs = (email: string) => {
  window.location.hash = '#/test';
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /No Active Event/i }));
  fireEvent.change(screen.getByLabelText(/Preview account/i), { target: { value: email } });
  fireEvent.click(screen.getByRole('button', { name: /Open Attendee App/i }));
};

describe('critical journeys', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '';
  });

  it('gives a volunteer the Edit programme tool only when the organiser allows it', () => {
    openAs('ananya.das@iith.ac.in'); // calendar access
    expect(screen.getByRole('button', { name: /Edit programme/i })).toBeInTheDocument();
  });

  it('hides the Edit programme tool from a volunteer without calendar access', () => {
    openAs('vikram.menon@iith.ac.in'); // no extra access
    expect(screen.getByText(/Team Chat/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Edit programme/i })).not.toBeInTheDocument();
  });

  it('keeps volunteer-only tools away from exhibitors', () => {
    openAs('optolab.exhibitor@gmail.com');
    expect(screen.queryByRole('button', { name: /Edit programme/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/Team Chat/i)).not.toBeInTheDocument();
  });

  it('moves between conference days from the banner only', () => {
    window.location.hash = '#/test';
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /No Active Event/i }));
    fireEvent.click(screen.getByRole('button', { name: /Open Attendee App/i }));
    const tablist = screen.getByRole('tablist', { name: /Conference day/i });
    const before = within(tablist).getAllByRole('tab').findIndex((t) => t.getAttribute('aria-selected') === 'true');
    fireEvent.click(screen.getByRole('button', { name: /Next day/i }));
    const after = within(tablist).getAllByRole('tab').findIndex((t) => t.getAttribute('aria-selected') === 'true');
    expect(after).toBe(before + 1);
    fireEvent.click(screen.getByRole('button', { name: /Previous day/i }));
    expect(within(tablist).getAllByRole('tab')[before]).toHaveAttribute('aria-selected', 'true');
  });

  it('adds exhibitors from an uploaded sheet in Organiser Studio', async () => {
    window.location.hash = '#/test';
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Open Organiser Studio \(Desktop\)/i }));
    fireEvent.click(await screen.findByRole('button', { name: /^Exhibition$/i }));
    const input = document.querySelector('input[type="file"][accept*=".xlsx"]') as HTMLInputElement;
    const csv = 'Company,Email,Booth\nAlpha Optics,alpha@example.com,E-21\n';
    const file = new File([csv], 'exhibitors.csv', { type: 'text/csv' });
    Object.defineProperty(file, 'text', { value: () => Promise.resolve(csv) });
    fireEvent.change(input, { target: { files: [file] } });
    expect(await screen.findByText(/1 added/i)).toBeInTheDocument();
    expect(screen.getByDisplayValue('E-21')).toBeInTheDocument();
  });
});

describe('upload and keyboard safety', () => {
  it('refuses oversized sheets before reading them', async () => {
    const { readTableFile } = await import('./utils/exhibitorImport');
    const big = new File(['x'], 'big.csv');
    Object.defineProperty(big, 'size', { value: 6 * 1024 * 1024 });
    await expect(readTableFile(big)).rejects.toThrow(/larger than 5 MB/);
  });

  it('closes an open dialog with Escape', async () => {
    window.location.hash = '#/test';
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /No Active Event/i }));
    fireEvent.click(screen.getByRole('button', { name: /Open Attendee App/i }));
    fireEvent.click(screen.getAllByRole('button', { name: /^Scan/i })[0]);
    expect(await screen.findByRole('dialog', { name: /Scan QR Code/i })).toBeInTheDocument();
    // No camera in the test browser: the typed-code fallback must be offered
    expect(await screen.findByLabelText(/Enter code manually/i)).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: /Scan QR Code/i })).not.toBeInTheDocument();
  });
});
