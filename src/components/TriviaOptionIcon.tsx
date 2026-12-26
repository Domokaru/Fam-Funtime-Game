import React from 'react';
import { Gift, Sparkles, Star, Trees } from 'lucide-react';
import type { TriviaOptionKey } from '../shared/gameTypes';

interface TriviaOptionIconProps {
  option: TriviaOptionKey;
  className?: string;
}

export const TriviaOptionIcon: React.FC<TriviaOptionIconProps> = ({
  option,
  className = 'h-5 w-5',
}) => {
  switch (option) {
    case 'A':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'B':
      return <Trees className={className} aria-hidden="true" />;
    case 'C':
      return <Star className={className} aria-hidden="true" />;
    case 'D':
      return <Gift className={className} aria-hidden="true" />;
  }
};
