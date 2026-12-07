import type { ReactNode } from 'react';
import {
  INTERACTION_TYPE_LABELS,
  LEAD_STAGE_LABELS,
  USER_ROLE_LABELS,
  type InteractionType,
  type LeadStage,
  type UserRole
} from '../../types/domain';

export type BadgeVariant = 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'secondary';

export interface BadgeProps {
  stage?: LeadStage;
  role?: UserRole;
  interactionType?: InteractionType;
  variant?: BadgeVariant;
  children?: ReactNode;
  className?: string;
}

const STAGE_STYLE_MAP: Record<LeadStage, string> = {
  NOVO: 'border-[color-mix(in_srgb,var(--text-secondary)_40%,transparent)] bg-[color-mix(in_srgb,var(--text-secondary)_14%,transparent)] text-[var(--text-primary)]',
  QUALIFICADO:
    'border-[color-mix(in_srgb,var(--color-accent)_45%,transparent)] bg-[color-mix(in_srgb,var(--color-accent)_14%,transparent)] text-[var(--color-accent)]',
  PROPOSTA_ENVIADA:
    'border-[color-mix(in_srgb,var(--color-primary)_45%,transparent)] bg-[color-mix(in_srgb,var(--color-primary)_16%,transparent)] text-[var(--color-primary)]',
  NEGOCIACAO:
    'border-[color-mix(in_srgb,var(--color-warning)_45%,transparent)] bg-[color-mix(in_srgb,var(--color-warning)_16%,transparent)] text-[var(--color-warning)]',
  GANHO:
    'border-[color-mix(in_srgb,var(--color-success)_45%,transparent)] bg-[color-mix(in_srgb,var(--color-success)_16%,transparent)] text-[var(--color-success)]',
  PERDIDO:
    'border-[color-mix(in_srgb,var(--color-danger)_45%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_16%,transparent)] text-[var(--color-danger)]'
};

const ROLE_STYLE_MAP: Record<UserRole, string> = {
  GESTOR:
    'border-[color-mix(in_srgb,var(--color-secondary)_55%,transparent)] bg-[color-mix(in_srgb,var(--color-secondary)_22%,transparent)] text-[var(--text-primary)]',
  VENDEDOR:
    'border-[color-mix(in_srgb,var(--color-primary)_45%,transparent)] bg-[color-mix(in_srgb,var(--color-primary)_16%,transparent)] text-[var(--color-accent)]'
};

const INTERACTION_STYLE_MAP: Record<InteractionType, string> = {
  LIGACAO:
    'border-[color-mix(in_srgb,var(--color-accent)_45%,transparent)] bg-[color-mix(in_srgb,var(--color-accent)_14%,transparent)] text-[var(--color-accent)]',
  WHATSAPP:
    'border-[color-mix(in_srgb,var(--color-success)_45%,transparent)] bg-[color-mix(in_srgb,var(--color-success)_16%,transparent)] text-[var(--color-success)]',
  EMAIL:
    'border-[color-mix(in_srgb,var(--color-secondary)_55%,transparent)] bg-[color-mix(in_srgb,var(--color-secondary)_22%,transparent)] text-[var(--text-primary)]',
  REUNIAO:
    'border-[color-mix(in_srgb,var(--color-warning)_45%,transparent)] bg-[color-mix(in_srgb,var(--color-warning)_16%,transparent)] text-[var(--color-warning)]',
  NOTA:
    'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
};

const VARIANT_STYLE_MAP: Record<BadgeVariant, string> = {
  neutral:
    'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]',
  info:
    'border-[color-mix(in_srgb,var(--color-accent)_45%,transparent)] bg-[color-mix(in_srgb,var(--color-accent)_14%,transparent)] text-[var(--color-accent)]',
  success:
    'border-[color-mix(in_srgb,var(--color-success)_45%,transparent)] bg-[color-mix(in_srgb,var(--color-success)_16%,transparent)] text-[var(--color-success)]',
  warning:
    'border-[color-mix(in_srgb,var(--color-warning)_45%,transparent)] bg-[color-mix(in_srgb,var(--color-warning)_16%,transparent)] text-[var(--color-warning)]',
  danger:
    'border-[color-mix(in_srgb,var(--color-danger)_45%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_16%,transparent)] text-[var(--color-danger)]',
  secondary:
    'border-[color-mix(in_srgb,var(--color-secondary)_55%,transparent)] bg-[color-mix(in_srgb,var(--color-secondary)_22%,transparent)] text-[var(--text-primary)]'
};

export function Badge({
  stage,
  role,
  interactionType,
  variant = 'neutral',
  children,
  className = ''
}: BadgeProps) {
  let colorClasses = VARIANT_STYLE_MAP[variant];
  let resolvedLabel: ReactNode = children;

  if (stage) {
    colorClasses = STAGE_STYLE_MAP[stage];
    resolvedLabel = children ?? LEAD_STAGE_LABELS[stage];
  } else if (role) {
    colorClasses = ROLE_STYLE_MAP[role];
    resolvedLabel = children ?? USER_ROLE_LABELS[role];
  } else if (interactionType) {
    colorClasses = INTERACTION_STYLE_MAP[interactionType];
    resolvedLabel = children ?? INTERACTION_TYPE_LABELS[interactionType];
  }

  return (
    <span
      className={[
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-wide whitespace-nowrap',
        colorClasses,
        className
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {resolvedLabel}
    </span>
  );
}
