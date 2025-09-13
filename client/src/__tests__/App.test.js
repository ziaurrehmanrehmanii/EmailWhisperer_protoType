import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from '../App';

test('renders header and navigation', () => {
  render(<MemoryRouter><App /></MemoryRouter>);
  expect(screen.getByText(/Email Whisperer/i)).toBeInTheDocument();
  // Nav links appear (Accounts link)
  expect(screen.getByText(/Accounts/i)).toBeInTheDocument();
});
