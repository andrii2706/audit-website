// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PersonCard } from '@/components/concept/parts';

const labels = { qualification: 'Кваліфікація', registry: 'Реєстровий номер' };
const member = { documentId: 'd1', name: 'Цуприк Наталія Андріївна', role: 'Керуюча партнерка', credential: 'Сертифікований аудитор · САР' };

describe('PersonCard: register number (client 18.12.2026)', () => {
  it('shows «Реєстровий номер» with the number on the full card', () => {
    render(<PersonCard m={{ ...member, auditorRegistryNumber: '102031' }} i={0} full labels={labels} />);
    expect(screen.getByText('Реєстровий номер: 102031')).toBeTruthy();
  });

  it('shows no line without a number, and none on the short (home page) card', () => {
    const { container, rerender } = render(<PersonCard m={member} i={0} full labels={labels} />);
    expect(container.querySelector('.exp')).toBeNull();
    rerender(<PersonCard m={{ ...member, auditorRegistryNumber: '102031' }} i={0} href="/uk/team#m-d1" labels={labels} />);
    expect(container.querySelector('.exp')).toBeNull();
  });
});
