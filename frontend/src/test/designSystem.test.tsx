import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingIndicator } from '@/components/feedback/LoadingIndicator';
import { PageHeader } from '@/components/shared/PageHeader';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Separator } from '@/components/ui/Separator';
import { Textarea } from '@/components/ui/Textarea';

describe('Design System Components', () => {
  it('renders Button variants, loading state, disabled state, and keyboard activation', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    render(
      <div>
        <Button variant="primary" size="md" onClick={onClick}>
          Submit
        </Button>
        <Button variant="outline" size="sm" isLoading>
          Saving
        </Button>
        <Button variant="destructive" size="lg" disabled>
          Delete
        </Button>
      </div>,
    );

    const submitBtn = screen.getByRole('button', { name: 'Submit' });
    expect(submitBtn.className).toContain('bg-primary');
    submitBtn.focus();
    await user.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledTimes(1);

    const savingBtn = screen.getByRole('button', { name: 'Saving' });
    expect(savingBtn).toBeDisabled();
    expect(savingBtn).toHaveAttribute('aria-busy', 'true');

    const deleteBtn = screen.getByRole('button', { name: 'Delete' });
    expect(deleteBtn).toBeDisabled();
    expect(deleteBtn.className).toContain('bg-destructive');
  });

  it('associates Input and Textarea labels, hints, and accessible errors', () => {
    render(
      <form>
        <Input label="College ID" hint="Lowercase slug" placeholder="mit-coe" required />
        <Input label="Email" error="Email is invalid" defaultValue="bad" />
        <Textarea label="Question" error="Question is too short" />
      </form>,
    );

    const collegeInput = screen.getByLabelText(/College ID/i);
    expect(collegeInput).toBeRequired();
    expect(collegeInput).toHaveAccessibleDescription('Lowercase slug');

    const emailInput = screen.getByLabelText(/Email/i);
    expect(emailInput).toHaveAttribute('aria-invalid', 'true');
    expect(emailInput).toHaveAccessibleDescription('Email is invalid');

    const questionField = screen.getByLabelText(/Question/i);
    expect(questionField).toHaveAttribute('aria-invalid', 'true');
    expect(questionField).toHaveAccessibleDescription('Question is too short');
  });

  it('prevents dangling aria-describedby references when Input or Textarea receives both hint and error', () => {
    render(
      <form>
        <Input label="Hint Only Input" hint="Helpful hint" />
        <Input label="Error Only Input" error="Invalid input" />
        <Input label="Both Input" hint="Suppressed input hint" error="Input error wins" />
        <Textarea label="Hint Only Textarea" hint="Helpful textarea hint" />
        <Textarea label="Error Only Textarea" error="Invalid textarea" />
        <Textarea
          label="Both Textarea"
          hint="Suppressed textarea hint"
          error="Textarea error wins"
        />
      </form>,
    );

    const assertSingleExistingDescribedBy = (element: HTMLElement, expectedText: string) => {
      const describedBy = element.getAttribute('aria-describedby');
      expect(describedBy).toBeTruthy();
      const ids = (describedBy ?? '').split(/\s+/).filter(Boolean);
      expect(ids).toHaveLength(1);
      const target = ids[0] ? document.getElementById(ids[0]) : null;
      expect(target).not.toBeNull();
      expect(target).toHaveTextContent(expectedText);
    };

    const hintOnlyInput = screen.getByLabelText('Hint Only Input');
    expect(hintOnlyInput).not.toHaveAttribute('aria-invalid');
    assertSingleExistingDescribedBy(hintOnlyInput, 'Helpful hint');

    const errorOnlyInput = screen.getByLabelText('Error Only Input');
    expect(errorOnlyInput).toHaveAttribute('aria-invalid', 'true');
    assertSingleExistingDescribedBy(errorOnlyInput, 'Invalid input');

    const bothInput = screen.getByLabelText('Both Input');
    expect(bothInput).toHaveAttribute('aria-invalid', 'true');
    assertSingleExistingDescribedBy(bothInput, 'Input error wins');
    expect(screen.queryByText('Suppressed input hint')).not.toBeInTheDocument();

    const hintOnlyTextarea = screen.getByLabelText('Hint Only Textarea');
    expect(hintOnlyTextarea).not.toHaveAttribute('aria-invalid');
    assertSingleExistingDescribedBy(hintOnlyTextarea, 'Helpful textarea hint');

    const errorOnlyTextarea = screen.getByLabelText('Error Only Textarea');
    expect(errorOnlyTextarea).toHaveAttribute('aria-invalid', 'true');
    assertSingleExistingDescribedBy(errorOnlyTextarea, 'Invalid textarea');

    const bothTextarea = screen.getByLabelText('Both Textarea');
    expect(bothTextarea).toHaveAttribute('aria-invalid', 'true');
    assertSingleExistingDescribedBy(bothTextarea, 'Textarea error wins');
    expect(screen.queryByText('Suppressed textarea hint')).not.toBeInTheDocument();
  });

  it('renders Card, Badge variants, Avatar initials/image, and Separator', () => {
    render(
      <div>
        <Card>
          <CardHeader>
            <CardTitle>Institutional Overview</CardTitle>
            <CardDescription>Verified details</CardDescription>
          </CardHeader>
          <CardContent>
            <Badge variant="success">Active</Badge>
            <Badge variant="warning">Pending</Badge>
            <Badge variant="info">Preview</Badge>
            <Avatar name="Aditi Sharma" size="md" />
            <Separator decorative={false} orientation="horizontal" />
          </CardContent>
        </Card>
      </div>,
    );

    expect(screen.getByRole('heading', { name: 'Institutional Overview' })).toBeInTheDocument();
    expect(screen.getByText('Active').className).toContain('text-success');
    expect(screen.getByText('Pending').className).toContain('text-warning');
    expect(screen.getByText('Preview').className).toContain('text-info');
    expect(screen.getByRole('img', { name: 'Aditi Sharma' })).toHaveTextContent('AS');
    expect(screen.getByRole('separator')).toHaveAttribute('aria-orientation', 'horizontal');
  });

  it('renders LoadingIndicator, EmptyState, ErrorState, and PageHeader', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    render(
      <div>
        <PageHeader
          eyebrow="Diagnostics"
          title="System Overview"
          description="Monitor service state."
          badge={<Badge variant="primary">F2</Badge>}
        />
        <LoadingIndicator variant="panel" label="Loading records..." />
        <EmptyState title="No items yet" description="Items will appear here." />
        <ErrorState
          title="Request failed"
          message="Network timeout"
          onRetry={onRetry}
          retryLabel="Try again"
        />
      </div>,
    );

    expect(screen.getByRole('heading', { name: 'System Overview' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Loading records...');
    expect(screen.getByRole('heading', { name: 'No items yet' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Network timeout');

    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('renders Select with label, placeholder, options, disabled state, error precedence, and selection', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <form>
        <Select
          label="Enquiry Category"
          placeholder="Select a category"
          hint="Choose the closest topic"
          required
          defaultValue=""
          onChange={onChange}
          options={[
            { value: 'ADMISSIONS', label: 'Admissions' },
            { value: 'FEES', label: 'Fees' },
            { value: 'HOSTEL', label: 'Hostel', disabled: true },
          ]}
        />
        <Select
          label="Error Precedence Select"
          hint="Suppressed select hint"
          error="Category is required"
          defaultValue=""
          options={[{ value: 'GENERAL', label: 'General' }]}
        />
        <Select
          label="Disabled Select"
          disabled
          defaultValue="GENERAL"
          options={[{ value: 'GENERAL', label: 'General' }]}
        />
      </form>,
    );

    const categorySelect = screen.getByLabelText(/Enquiry Category/i);
    expect(categorySelect).toBeRequired();
    expect(categorySelect).toHaveAccessibleDescription('Choose the closest topic');
    expect(screen.getByRole('option', { name: 'Select a category' })).toBeDisabled();
    expect(screen.getByRole('option', { name: 'Hostel' })).toBeDisabled();

    await user.selectOptions(categorySelect, 'FEES');
    expect(categorySelect).toHaveValue('FEES');
    expect(onChange).toHaveBeenCalledTimes(1);

    const errorSelect = screen.getByLabelText('Error Precedence Select');
    expect(errorSelect).toHaveAttribute('aria-invalid', 'true');
    expect(errorSelect).toHaveAccessibleDescription('Category is required');
    expect(screen.queryByText('Suppressed select hint')).not.toBeInTheDocument();

    expect(screen.getByLabelText('Disabled Select')).toBeDisabled();
  });

  it('merges caller aria-describedby without duplicates and protects aria-invalid when Select has errors', () => {
    render(
      <form>
        <p id="ext-desc-1">External description one</p>
        <p id="ext-desc-2">External description two</p>

        <Select
          id="sel-caller-only"
          label="Caller Only"
          aria-describedby="ext-desc-1"
          aria-invalid="grammar"
          defaultValue="GENERAL"
          options={[{ value: 'GENERAL', label: 'General' }]}
        />

        <Select
          id="sel-hint-merge"
          label="Hint Merge"
          hint="Internal hint"
          aria-describedby="ext-desc-1 ext-desc-1 sel-hint-merge-hint"
          defaultValue="GENERAL"
          options={[{ value: 'GENERAL', label: 'General' }]}
        />

        <Select
          id="sel-error-merge"
          label="Error Merge"
          error="Internal error"
          aria-describedby="ext-desc-1 ext-desc-2 sel-error-merge-error"
          aria-invalid={false}
          defaultValue="GENERAL"
          options={[{ value: 'GENERAL', label: 'General' }]}
        />
      </form>,
    );

    const callerOnly = screen.getByLabelText('Caller Only');
    expect(callerOnly).toHaveAttribute('aria-describedby', 'ext-desc-1');
    expect(callerOnly).toHaveAttribute('aria-invalid', 'grammar');

    const hintMerge = screen.getByLabelText('Hint Merge');
    expect(hintMerge.getAttribute('aria-describedby')).toBe('ext-desc-1 sel-hint-merge-hint');
    expect(hintMerge).toHaveAccessibleDescription('External description one Internal hint');

    const errorMerge = screen.getByLabelText('Error Merge');
    expect(errorMerge.getAttribute('aria-describedby')).toBe(
      'ext-desc-1 ext-desc-2 sel-error-merge-error',
    );
    expect(errorMerge).toHaveAttribute('aria-invalid', 'true');
    expect(errorMerge).toHaveAccessibleDescription(
      'External description one External description two Internal error',
    );
  });
});
