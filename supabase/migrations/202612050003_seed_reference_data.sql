-- Non-destructive seed for default academic subjects and semesters

INSERT INTO public.subjects (name, code, description, department, icon, color, is_custom, topic_count)
VALUES
  ('Mechanical Eng', 'ME201', 'Thermodynamics, heat transfer, and solid mechanics', 'Mechanical Engineering', 'cog', '#3A2FD0', FALSE, 5),
  ('Computer Science', 'CS204', 'Data structures, algorithms, operating systems, and DBMS', 'Computer Science', 'cpu', '#7C3AED', FALSE, 6),
  ('AI & Neural Nets', 'AI301', 'Deep learning, backpropagation, and machine learning foundations', 'Artificial Intelligence', 'brain', '#8127CF', FALSE, 3),
  ('Electronics', 'EC202', 'Digital logic, K-maps, and microcontrollers', 'Electrical & Electronics', 'zap', '#D97706', FALSE, 3),
  ('Fluid Mechanics', 'ME204', 'Bernoulli equation, pipe flow, and lab viva guides', 'Mechanical Engineering', 'droplet', '#059669', FALSE, 4),
  ('Biotech', 'BT210', 'Genomics, CRISPR-Cas9, and molecular biology', 'Biotechnology', 'dna', '#0D9488', FALSE, 2),
  ('Robotics', 'RB305', 'Kinematics, DH parameters, and control systems', 'Robotics & Control', 'robot', '#2563EB', FALSE, 2)
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.semesters (semester_number, name, short_name)
VALUES
  (1, 'Semester 1', 'Sem 1'),
  (2, 'Semester 2', 'Sem 2'),
  (3, 'Semester 3', 'Sem 3'),
  (4, 'Semester 4', 'Sem 4'),
  (5, 'Semester 5', 'Sem 5'),
  (6, 'Semester 6', 'Sem 6'),
  (7, 'Semester 7', 'Sem 7'),
  (8, 'Semester 8', 'Sem 8')
ON CONFLICT (semester_number) DO NOTHING;
