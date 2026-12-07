interface PlaceholderScreenProps {
  title: string;
  message?: string;
}

export function PlaceholderScreen({ title, message }: PlaceholderScreenProps) {
  return (
    <div className="screen">
      <h1 className="page-title">{title}</h1>
      {message ? <p className="muted">{message}</p> : null}
    </div>
  );
}
