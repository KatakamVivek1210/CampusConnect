import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from '../App';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import api from '../api/client';

vi.mock('../api/client', async () => {
  const actual = await vi.importActual('../api/client');
  return {
    ...actual,
    default: {
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
    },
  };
});

describe('CampusConnect Frontend Routing & Role Protection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('redirects unauthenticated visitors to Login page', async () => {
    api.get.mockRejectedValueOnce(new Error('Unauthorized'));

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <ToastProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('CampusConnect')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
    });
  });

  it('redirects student away from /admin to /student dashboard', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/auth/me') {
        return Promise.resolve({
          data: {
            data: {
              user: { _id: 'u1', name: 'Aarav Patel', email: 's1@campus.edu', role: 'student', isActive: true },
              profile: { rollNumber: 'CC25CSE0001' },
            },
          },
        });
      }
      if (url === '/notifications/unread-count') {
        return Promise.resolve({ data: { data: { count: 2 } } });
      }
      if (url === '/dashboard/summary') {
        return Promise.resolve({
          data: {
            data: {
              stats: { overallAttendance: 92, pendingAssignments: 1, upcomingExams: 1, publishedResults: 2 },
              subjectAttendance: [],
              todaysTimetable: [],
              recentMarks: [],
              pendingAssignmentsList: [],
            },
          },
        });
      }
      return Promise.resolve({ data: { data: {} } });
    });

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <ToastProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Student Dashboard')).toBeInTheDocument();
      expect(screen.getByText('92%')).toBeInTheDocument();
    });
  });
});
