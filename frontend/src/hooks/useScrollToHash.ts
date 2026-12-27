import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

function scrollElementByHash(hash: string): void {
  const targetId = hash.replace(/^#/, '');
  if (!targetId) {
    return;
  }
  const targetElement = document.getElementById(targetId);
  if (targetElement && typeof targetElement.scrollIntoView === 'function') {
    targetElement.scrollIntoView({ behavior: 'smooth' });
  }
}

export function useScrollToHash(): void {
  const { hash } = useLocation();

  useEffect(() => {
    if (hash) {
      scrollElementByHash(hash);
    }
  }, [hash]);
}
