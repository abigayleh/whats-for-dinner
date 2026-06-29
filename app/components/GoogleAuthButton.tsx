import GoogleIcon from '@mui/icons-material/Google';
import authStyles from '../auth/styles.module.scss';

interface Props {
  onClick: () => void;
  label: string;
}

export default function GoogleAuthButton({ onClick, label }: Props) {
  return (
    <button type="button" onClick={onClick} className={authStyles.secondaryBtn}>
      <div className={authStyles.googleBtnContent}>
        <GoogleIcon fontSize="small" className={authStyles.googleIcon} />
        <span>{label}</span>
      </div>
    </button>
  );
}
