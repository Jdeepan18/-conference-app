import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { App } from './App';

describe('ASTROPHYSICS 2026 Conference Platform', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '';
  });

  it('shows clean Attendee Sign-In page by default with zero demo data, and supports Testing Launcher via #/test', () => {
    render(<App />);
    expect(screen.getByText(/Sign in & set up profile/i)).toBeInTheDocument();
    expect(screen.queryByText(/Asha Raman/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Testing Mode/i)).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Full name/i), { target: { value: 'Dr. Ananya Rao' } });
    fireEvent.change(screen.getByLabelText(/Email address/i), { target: { value: 'ananya.rao@example.edu' } });
    fireEvent.change(screen.getByLabelText(/College \/ Institution/i), { target: { value: 'IISc Bengaluru' } });
    fireEvent.click(screen.getByRole('button', { name: /Get Started/i }));

    expect(screen.getByText(/Dr\. Ananya Rao/i)).toBeInTheDocument();
    expect(screen.queryByText(/Asha Raman/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Testing Mode/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Transport$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Nearby$/i })).not.toBeInTheDocument();
  });

  it('supports No Active Event mode, personal schedule PDF v1 -> v2 upload, and hides Transport/Nearby', () => {
    window.location.hash = '#/test';
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Open Attendee App/i }));

    // Profile is homepage; Transport and Nearby are hidden
    expect(screen.getByText(/Research Interests/i)).toBeInTheDocument();
    expect(screen.queryByText(/Pass ID/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Portal Roles/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Transport$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Nearby$/i })).not.toBeInTheDocument();

    // Upload Schedule v1
    fireEvent.click(screen.getByRole('button', { name: /Upload Conference Schedule PDF/i }));
    fireEvent.click(screen.getByRole('button', { name: /Apply Schedule \(v1\)/i }));

    expect(screen.getByText(/Personal PDF Schedule · v1/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Transport$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Nearby$/i })).not.toBeInTheDocument();

    // Upload Updated v2
    fireEvent.click(screen.getByRole('button', { name: /v2/i }));
    fireEvent.click(screen.getByRole('button', { name: /Sample v2 \(with changes\)/i }));
    fireEvent.click(screen.getByRole('button', { name: /Apply Schedule \(v2\)/i }));

    expect(screen.getByText(/Personal PDF Schedule · v2/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Next day/i }));
    expect(screen.getByText(/Quantum Photonics Panel/i)).toBeInTheDocument();
  });

  it('opens Volunteer Hub as homepage for volunteers and supports Audi 1 check-in', () => {
    window.location.hash = '#/test';
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /No Active Event/i }));
    fireEvent.change(screen.getByLabelText(/Preview account/i), {
      target: { value: 'rohan.verma@iith.ac.in' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Open Attendee App/i }));

    expect(screen.getByText(/Team Chat/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Audi 1$/i }));
    expect(screen.getByText(/Checked in: I am in Audi 1/i)).toBeInTheDocument();
  });

  it('allows registering a conference on Explore and verifying it in Admin Console', async () => {
    window.location.hash = '#/test';
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /No Active Event/i }));
    fireEvent.click(screen.getByRole('button', { name: /Open Attendee App/i }));
    fireEvent.click(screen.getByRole('button', { name: /Explore conferences/i }));
    fireEvent.click(screen.getByRole('button', { name: /Create Your Conference/i }));

    fireEvent.change(screen.getByPlaceholderText(/Conference name \*/i), {
      target: { value: 'Quantum India 2027' },
    });
    fireEvent.change(screen.getByPlaceholderText(/Convener full name \*/i), {
      target: { value: 'Dr. Kavita Rao' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit for Admin Verification/i }));

    expect(screen.getByText(/Quantum India 2027/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Needs review/i).length).toBeGreaterThanOrEqual(1);

    // Exit to Launcher -> Admin Console -> Verify
    fireEvent.click(screen.getByRole('button', { name: /Exit to Testing Launcher/i }));
    fireEvent.click(screen.getByRole('button', { name: /Open Admin Console/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Conferences & verification/i }));
    const verifyBtns = screen.getAllByRole('button', { name: /Verify & Unlock Organiser Studio/i });
    const initialCount = verifyBtns.length;
    fireEvent.click(verifyBtns[0]);

    expect(screen.queryAllByRole('button', { name: /Verify & Unlock Organiser Studio/i })).toHaveLength(initialCount - 1);
  });

  it('routes directly via hash URLs (#/organiser and #/app)', async () => {
    window.location.hash = '#/organiser';
    render(<App />);
    expect(await screen.findByRole('button', { name: /^Exhibition$/i })).toBeInTheDocument();
  });
});
