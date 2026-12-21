import { useState, useCallback, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { TipsFlow } from './TipsFlow';
import { setMeta } from '@/db/db';

type TipNum = 1 | 2 | 3;

export function TipsScreen() {
  const navigate = useNavigate();
  const { tip } = useParams<{ tip: string }>();

  const [currentTip, setCurrentTip] = useState<TipNum>(1);

  useEffect(() => {
    const num = Number(tip);
    if (num >= 1 && num <= 3) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- initializing state from route param on mount
      setCurrentTip(num as TipNum);
    }
  }, [tip]);

  const handleSkip = useCallback(async () => {
    await setMeta('tipsSeen', 'true');
    navigate('/');
  }, [navigate]);

  const handleNext = useCallback(
    (next: TipNum) => {
      setCurrentTip(next);
    },
    [],
  );

  const handleComplete = useCallback(async () => {
    await setMeta('tipsSeen', 'true');
    navigate('/');
  }, [navigate]);

  return (
    <div className="screen screen--tips">
      <TipsFlow
        currentTip={currentTip}
        onComplete={handleComplete}
        onSkip={handleSkip}
        onNext={handleNext}
      />
    </div>
  );
}

export default TipsScreen;
