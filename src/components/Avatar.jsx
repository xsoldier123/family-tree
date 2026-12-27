import { useState } from 'react';
import { getAvatarColor, getInitials } from '../lib/formatters';

export default function Avatar({ name, photoUrl, size = 'md', className = '' }) {
  const [imageError, setImageError] = useState(false);

  const sizeClasses = {
    sm: 'h-9 w-9 text-xs',
    md: 'h-12 w-12 text-sm',
    lg: 'h-16 w-16 text-lg',
    xl: 'h-24 w-24 text-2xl',
  };

  const dims = sizeClasses[size] || sizeClasses.md;

  if (photoUrl && !imageError) {
    return (
      <img
        src={photoUrl}
        alt={name || 'Profile photo'}
        onError={() => setImageError(true)}
        className={`${dims} rounded-full object-cover ring-2 ring-white shadow-sm shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={name || 'Unknown person'}
      className={`${dims} ${getAvatarColor(name)} rounded-full flex items-center justify-center font-semibold ring-2 ring-white shadow-sm shrink-0 ${className}`}
    >
      {getInitials(name)}
    </div>
  );
}
