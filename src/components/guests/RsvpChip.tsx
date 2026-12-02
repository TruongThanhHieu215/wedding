import { Chip } from '@mui/material';
import { RSVP_COLOR, RSVP_LABEL } from '../../constants/labels';
import type { RsvpStatus } from '../../types';

export function RsvpChip({ rsvp }: { rsvp: RsvpStatus }) {
  return <Chip size="small" variant="outlined" color={RSVP_COLOR[rsvp]} label={RSVP_LABEL[rsvp]} />;
}
