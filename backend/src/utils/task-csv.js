const csvCell = (value) => {
  let text = value == null ? '' : String(value);
  if (/^[\u0000-\u0020]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

export const tasksToCsv = (tasks) => {
  const rows = [
    ['Title', 'Description', 'Status', 'Due Date', 'Assigned To', 'Assigned By', 'Labels', 'Created'],
    ...tasks.map((task) => [
      task.title,
      task.description,
      task.status,
      task.dueDate ? task.dueDate.toISOString().slice(0, 10) : '',
      task.assignedTo?.fullname || task.assignedTo?.username || '',
      task.assignedBy?.fullname || task.assignedBy?.username || '',
      (task.labels || []).join('; '),
      task.createdAt ? task.createdAt.toISOString() : '',
    ]),
  ];

  return `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`;
};
