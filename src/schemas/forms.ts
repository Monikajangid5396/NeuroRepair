import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid work email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
  rememberMe: z.boolean().optional(),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.'),
    email: z.string().trim().email('Enter a valid work email address.'),
    password: z.string().min(8, 'Password must be at least 8 characters.'),
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
    acceptTerms: z.boolean().refine((val) => val === true, {
      message: 'You must accept the terms and privacy policy.',
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  });

export type RegisterFormValues = z.infer<typeof registerSchema>;

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Enter the email address associated with your account.'),
});

export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;

export const bugReportSchema = z.object({
  repositoryId: z.string().min(1, 'Select a repository.'),
  branch: z.string().trim().min(1, 'Specify the target branch.'),
  title: z.string().trim().min(5, 'Bug title must be at least 5 characters.').max(140, 'Keep the title under 140 characters.'),
  description: z.string().trim().min(15, 'Provide at least 15 characters describing the defect.'),
  errorMessage: z.string().trim().min(2, 'Enter the error message or exception summary.'),
  stackTrace: z.string().trim().optional(),
  relatedFile: z.string().trim().optional(),
  expectedBehavior: z.string().trim().min(5, 'Describe the expected behavior.'),
  actualBehavior: z.string().trim().min(5, 'Describe the actual behavior.'),
  reproductionSteps: z.string().trim().min(5, 'Provide reproduction steps.'),
  failingTest: z.string().trim().optional(),
});

export type BugReportFormValues = z.infer<typeof bugReportSchema>;

export const projectSchema = z.object({
  name: z.string().trim().min(2, 'Project name must be at least 2 characters.').max(80),
  description: z.string().trim().min(10, 'Add a short project description (at least 10 characters).'),
  repositoryName: z.string().trim().min(2, 'Provide a repository reference.'),
  owner: z.string().trim().min(2, 'Assign a project owner.'),
});

export type ProjectFormValues = z.infer<typeof projectSchema>;

export const repositorySchema = z.object({
  name: z.string().trim().min(2, 'Repository name is required (e.g., org/service).'),
  provider: z.enum(['github', 'gitlab', 'zip_archive']),
  defaultBranch: z.string().trim().min(1, 'Default branch is required.'),
  language: z.string().trim().min(1, 'Primary language is required.'),
});

export type RepositoryFormValues = z.infer<typeof repositorySchema>;

export const experimentSchema = z.object({
  name: z.string().trim().min(3, 'Experiment name must be at least 3 characters.'),
  modelName: z.string().trim().min(2, 'Select or enter a model architecture.'),
  datasetName: z.string().trim().min(1, 'Select a dataset.'),
  epochs: z.coerce.number().int().min(1).max(200),
  learningRate: z.coerce.number().positive().max(1),
  batchSize: z.coerce.number().int().min(1).max(1024),
});

export type ExperimentFormValues = z.infer<typeof experimentSchema>;
