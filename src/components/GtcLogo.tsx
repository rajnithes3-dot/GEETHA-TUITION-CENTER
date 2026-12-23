import React, {useState} from 'react';
import {useApp} from '../contexts/AppContext';

export const GtcLogo: React.FC<{size?: 'sm' | 'md' | 'lg'; className?: string}> = ({size = 'md', className = ''}) => {
  const {resolvedLogoUrl, bootstrap} = useApp();
  const [errored, setErrored] = useState(false);

  const dims = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-16 w-16' : 'h-10 w-10';

  if (errored || !resolvedLogoUrl) {
    return (
      <div
        className={`${dims} ${className} rounded-lg bg-[#171717] border border-[#39C95A]/50 flex items-center justify-center shrink-0`}
        aria-label={bootstrap?.institution.name || 'GTC Logo'}
      >
        <span className="font-bold text-xs tracking-tight text-white">GTC</span>
      </div>
    );
  }

  return (
    <img
      src={resolvedLogoUrl}
      alt={`${bootstrap?.institution.name || 'Geetha Tuition Centre'} Logo`}
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className={`${dims} ${className} rounded-lg object-cover bg-white border border-neutral-200/30 shrink-0`}
    />
  );
};
