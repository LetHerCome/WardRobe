type Question = { title: string; text: string; yes: string; no: string; danger?: boolean };

export const confirm = async ({ title, text }: Question) => window.confirm(`${title}\n\n${text}`);
