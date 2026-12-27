import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Badge, Button, Card, EmptyState, Modal } from './index';

describe('Shared UI Primitives', () => {
  it('renders Button variants and invokes onClick', async () => {
    const onClick = vi.fn();
    render(
      <Button variant="primary" size="lg" onClick={onClick}>
        Spin All
      </Button>
    );

    const button = screen.getByRole('button', { name: 'Spin All' });
    expect(button).toHaveClass('ui-button', 'ui-button--primary', 'ui-button--lg');

    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('renders Card with accent="who" and Badge with tone="forWhat"', () => {
    render(
      <Card accent="who" elevated data-testid="accent-card">
        <Badge tone="forWhat">Purpose</Badge>
      </Card>
    );

    expect(screen.getByTestId('accent-card')).toHaveClass('ui-card', 'ui-card--elevated', 'ui-card--accent-who');
    expect(screen.getByText('Purpose')).toHaveClass('ui-badge', 'ui-badge--forWhat');
  });

  it('renders nothing when Modal open is false', () => {
    render(
      <Modal open={false} title="Edit Idea" onClose={vi.fn()}>
        Hidden Body
      </Modal>
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText('Hidden Body')).not.toBeInTheDocument();
  });

  it('renders Modal when open and closes on Escape or close button', async () => {
    const onClose = vi.fn();
    render(
      <Modal open title="Edit Idea" onClose={onClose} footer={<Button>Save</Button>}>
        Body content
      </Modal>
    );

    const dialog = screen.getByRole('dialog', { name: 'Edit Idea' });
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByText('Body content')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();

    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole('button', { name: /close/i }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('renders EmptyState with title, description, and action button', async () => {
    const onSpin = vi.fn();
    render(
      <EmptyState
        icon={<span aria-hidden="true">✦</span>}
        title="No Ideas"
        description="Spin to begin"
        action={<Button onClick={onSpin}>Spin</Button>}
      />
    );

    expect(screen.getByText('No Ideas')).toBeInTheDocument();
    expect(screen.getByText('Spin to begin')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Spin' }));
    expect(onSpin).toHaveBeenCalledTimes(1);
  });
});
