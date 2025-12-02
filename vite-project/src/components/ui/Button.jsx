import './Button.css';

const Button = ({ 
  children, 
  variant = 'primary', 
  size = 'medium',
  fullWidth = false,
  disabled = false,
  isLoading = false,
  icon,
  onClick,
  type = 'button',
  ...props 
}) => {
  const className = `
    btn 
    btn--${variant} 
    btn--${size} 
    ${fullWidth ? 'btn--full-width' : ''} 
    ${disabled || isLoading ? 'btn--disabled' : ''}
  `.trim().replace(/\s+/g, ' ');

  return (
    <button
      type={type}
      className={className}
      onClick={onClick}
      disabled={disabled || isLoading}
      {...props}
    >
      {icon && <span className="btn__icon">{icon}</span>}
      <span className="btn__text">
        {isLoading ? 'Loading...' : children}
      </span>
    </button>
  );
};

export default Button;
