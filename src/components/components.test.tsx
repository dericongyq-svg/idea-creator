import { useState } from 'react';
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

  it('dismisses Modal on backdrop click but not on dialog content click', async () => {
    const onClose = vi.fn();
    render(
      <Modal open title="Edit Idea" onClose={onClose}>
        <p>Inside content</p>
      </Modal>
    );

    const dialog = screen.getByRole('dialog', { name: 'Edit Idea' });
    await userEvent.click(screen.getByText('Inside content'));
    await userEvent.click(dialog);
    expect(onClose).not.toHaveBeenCalled();

    const backdrop = dialog.parentElement as HTMLElement;
    await userEvent.click(backdrop);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('moves focus into Modal, traps Tab/Shift+Tab, and restores focus to trigger on close', async () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <div>
          <Button onClick={() => setOpen(true)}>Open Modal</Button>
          <Button>Outside Button</Button>
          <Modal
            open={open}
            title="Accessible Dialog"
            onClose={() => setOpen(false)}
            footer={<Button onClick={() => setOpen(false)}>Confirm</Button>}
          >
            <input aria-label="Idea title" />
          </Modal>
        </div>
      );
    }

    render(<Harness />);

    const trigger = screen.getByRole('button', { name: 'Open Modal' });
    await userEvent.click(trigger);

    const closeButton = screen.getByRole('button', { name: 'Close modal' });
    const input = screen.getByRole('textbox', { name: 'Idea title' });
    const confirmButton = screen.getByRole('button', { name: 'Confirm' });
    const outsideButton = screen.getByRole('button', { name: 'Outside Button' });

    // Initial focus moves inside dialog (first focusable control)
    expect(closeButton).toHaveFocus();

    // Shift+Tab from first focusable wraps to last
    await userEvent.tab({ shift: true });
    expect(confirmButton).toHaveFocus();

    // Tab from last focusable wraps back to first
    await userEvent.tab();
    expect(closeButton).toHaveFocus();

    // Forward tabbing cycles through modal controls without reaching outside button
    await userEvent.tab();
    expect(input).toHaveFocus();
    await userEvent.tab();
    expect(confirmButton).toHaveFocus();
    expect(outsideButton).not.toHaveFocus();

    // Closing restores focus to the trigger
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('keeps focus stable when onClose identity changes while Modal stays open', async () => {
    const firstClose = vi.fn();
    const secondClose = vi.fn();
    const { rerender } = render(
      <Modal open title="Edit Idea" onClose={firstClose}>
        <input aria-label="Draft note" />
      </Modal>
    );

    const input = screen.getByRole('textbox', { name: 'Draft note' });
    await userEvent.click(input);
    expect(input).toHaveFocus();

    rerender(
      <Modal open title="Edit Idea" onClose={secondClose}>
        <input aria-label="Draft note" />
      </Modal>
    );
    expect(input).toHaveFocus();

    await userEvent.keyboard('{Escape}');
    expect(firstClose).not.toHaveBeenCalled();
    expect(secondClose).toHaveBeenCalledTimes(1);
  });
});
