import CircleRounded from '@mui/icons-material/CircleRounded';
import { Tooltip } from '@mui/material';
import { SIDE_LABEL } from '../../constants/labels';
import type { Side } from '../../types';

/** Groom/bride marker: an MUI icon in the side's palette colour (info = groom, secondary = bride). */
export function SideDot({ side }: { side: Side }) {
  return (
    <Tooltip title={SIDE_LABEL[side]}>
      <CircleRounded color={side === 'groom' ? 'info' : 'secondary'} sx={{ fontSize: 10 }} aria-label={SIDE_LABEL[side]} />
    </Tooltip>
  );
}
