export default function Spinner({ size = 'md', color = 'primary' }) {
  const sizes = { sm: 'h-4 w-4', md: 'h-8 w-8', lg: 'h-12 w-12' };
  const colors = {
    primary: 'border-primary-700',
    white: 'border-white',
    accent: 'border-accent-500',
  };
  return (
    <div className="flex justify-center items-center">
      <div className={`${sizes[size]} ${colors[color]} animate-spin rounded-full border-4 border-t-transparent`} />
    </div>
  );
}
