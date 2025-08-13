import { PrismaClient, UserRole, ProjectStatus, TaskStatus, Priority } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Start seeding...');

  // Hash password for demo users
  const hashedPassword = await bcrypt.hash('password123', 10);

  // Create demo users
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@v3tasks.com' },
    update: {},
    create: {
      email: 'admin@v3tasks.com',
      password: hashedPassword,
      name: 'Admin User',
      role: UserRole.ADMIN,
    },
  });

  const managerUser = await prisma.user.upsert({
    where: { email: 'manager@v3tasks.com' },
    update: {},
    create: {
      email: 'manager@v3tasks.com',
      password: hashedPassword,
      name: 'Project Manager',
      role: UserRole.MANAGER,
    },
  });

  const memberUser = await prisma.user.upsert({
    where: { email: 'member@v3tasks.com' },
    update: {},
    create: {
      email: 'member@v3tasks.com',
      password: hashedPassword,
      name: 'Team Member',
      role: UserRole.MEMBER,
    },
  });

  // Create demo project
  const demoProject = await prisma.project.upsert({
    where: { code: 'DEMO' },
    update: {},
    create: {
      name: 'Demo Project',
      description: 'This is a demo project for v3Tasks',
      code: 'DEMO',
      icon: '🚀',
      color: '#3b82f6',
      status: ProjectStatus.ACTIVE,
      ownerId: adminUser.id,
      settings: {
        allowGuestAccess: false,
        defaultTaskStatus: TaskStatus.TODO,
        defaultTaskPriority: Priority.MEDIUM,
      },
    },
  });

  // Add project members
  await prisma.projectMember.createMany({
    data: [
      {
        projectId: demoProject.id,
        userId: managerUser.id,
        role: UserRole.MANAGER,
      },
      {
        projectId: demoProject.id,
        userId: memberUser.id,
        role: UserRole.MEMBER,
      },
    ],
    skipDuplicates: true,
  });

  // Create demo tasks
  const parentTask = await prisma.task.create({
    data: {
      title: 'Setup Development Environment',
      description: 'Prepare the development environment for the project',
      code: 'DEMO-1',
      priority: Priority.HIGH,
      status: TaskStatus.DONE,
      projectId: demoProject.id,
      creatorId: adminUser.id,
      assigneeId: memberUser.id,
      estimatedHours: 8,
      actualHours: 6,
      progress: 100,
      completedAt: new Date(),
    },
  });

  const _childTask1 = await prisma.task.create({
    data: {
      title: 'Install Node.js and npm',
      description: 'Install the latest LTS version of Node.js',
      code: 'DEMO-2',
      priority: Priority.MEDIUM,
      status: TaskStatus.DONE,
      projectId: demoProject.id,
      creatorId: adminUser.id,
      assigneeId: memberUser.id,
      parentId: parentTask.id,
      estimatedHours: 2,
      actualHours: 1,
      progress: 100,
      completedAt: new Date(),
    },
  });

  const childTask2 = await prisma.task.create({
    data: {
      title: 'Setup Database',
      description: 'Configure PostgreSQL database',
      code: 'DEMO-3',
      priority: Priority.HIGH,
      status: TaskStatus.IN_PROGRESS,
      projectId: demoProject.id,
      creatorId: managerUser.id,
      assigneeId: memberUser.id,
      parentId: parentTask.id,
      estimatedHours: 4,
      actualHours: 2,
      progress: 60,
    },
  });

  const independentTask = await prisma.task.create({
    data: {
      title: 'Write API Documentation',
      description: 'Create comprehensive API documentation',
      code: 'DEMO-4',
      priority: Priority.LOW,
      status: TaskStatus.TODO,
      projectId: demoProject.id,
      creatorId: managerUser.id,
      estimatedHours: 16,
      progress: 0,
    },
  });

  // Create task dependency
  await prisma.taskDependency.create({
    data: {
      dependentTaskId: independentTask.id,
      dependsOnTaskId: parentTask.id,
    },
  });

  // Create comments
  await prisma.comment.create({
    data: {
      content: 'Great work on setting up the development environment! 👍',
      taskId: parentTask.id,
      authorId: managerUser.id,
    },
  });

  await prisma.comment.create({
    data: {
      content: 'I encountered some issues with PostgreSQL setup. Need help with configuration.',
      taskId: childTask2.id,
      authorId: memberUser.id,
    },
  });

  // Create custom fields for the project
  const priorityField = await prisma.customField.create({
    data: {
      name: 'business_priority',
      label: 'Business Priority',
      type: 'SELECT',
      projectId: demoProject.id,
      isRequired: false,
      options: [
        { value: 'critical', label: 'Critical' },
        { value: 'important', label: 'Important' },
        { value: 'nice_to_have', label: 'Nice to Have' },
      ],
      position: 1,
    },
  });

  const effortField = await prisma.customField.create({
    data: {
      name: 'effort_points',
      label: 'Story Points',
      type: 'NUMBER',
      projectId: demoProject.id,
      isRequired: false,
      position: 2,
    },
  });

  // Add custom field values
  await prisma.customFieldValue.create({
    data: {
      customFieldId: priorityField.id,
      taskId: parentTask.id,
      value: 'critical',
    },
  });

  await prisma.customFieldValue.create({
    data: {
      customFieldId: effortField.id,
      taskId: parentTask.id,
      value: 8,
    },
  });

  // Create a default view
  await prisma.view.create({
    data: {
      name: 'Default Board',
      type: 'board',
      isDefault: true,
      isPublic: true,
      projectId: demoProject.id,
      creatorId: adminUser.id,
      config: {
        groupBy: 'status',
        showSubtasks: true,
        showCustomFields: ['business_priority', 'effort_points'],
      },
      columns: [
        { id: 'title', label: 'Title', visible: true, width: 200 },
        { id: 'assignee', label: 'Assignee', visible: true, width: 150 },
        { id: 'priority', label: 'Priority', visible: true, width: 100 },
        { id: 'dueDate', label: 'Due Date', visible: true, width: 120 },
      ],
      position: 1,
    },
  });

  console.log('Seeding finished.');
  console.log('Demo users created:');
  console.log('- admin@v3tasks.com (password: password123)');
  console.log('- manager@v3tasks.com (password: password123)');
  console.log('- member@v3tasks.com (password: password123)');
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });