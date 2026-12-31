import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  MinusCircle,
  XCircle,
} from 'lucide-react';
import { JobStatus, OutputStatus } from '../types';
import { getStatusColorClass, getStatusLabel } from '../lib/format';

interface StatusIndicatorProps {
  status: OutputStatus | JobStatus;
  size?: 'sm' | 'md';
  className?: string;
}

export function StatusIndicator({
  status,
  size = 'sm',
  className = '',
}: StatusIndicatorProps) {
  const colorClass = getStatusColorClass(status);
  const label = getStatusLabel(status);
  const iconClass = size === 'sm' ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0';
  const textClass = size === 'sm' ? 'text-xs font-medium' : 'text-sm font-medium';

  const renderIcon = () => {
    switch (status) {
      case 'completed':
        return <CheckCircle2 className={iconClass} />;
      case 'processing':
      case 'validating':
        return <Loader2 className={`${iconClass} animate-spin`} />;
      case 'partially_completed':
        return <AlertCircle className={iconClass} />;
      case 'failed':
        return <XCircle className={iconClass} />;
      case 'cancelled':
        return <MinusCircle className={iconClass} />;
      case 'waiting':
      case 'pending':
      case 'queued':
      default:
        return <Clock className={iconClass} />;
    }
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${colorClass} ${textClass} ${className}`}
    >
      {renderIcon()}
      <span>{label}</span>
    </span>
  );
}
