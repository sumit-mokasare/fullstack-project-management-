import mongoose from 'mongoose';
import { Project } from '../models/project.models.js';
import { ProjectMember } from '../models/projectmember.models.js';
import { asyncHandler } from '../utils/async-handler.js';
import { UserRolesEnum } from '../utils/constants.js';
import { apiResponse } from '../utils/api-response.js';
import { apiError } from '../utils/api-error.js';
import { User } from '../models/user.models.js';
import { logActivity } from '../utils/log-activity.js';
import { createNotification } from '../utils/notifications.js';
import { ProjectInvitation } from '../models/project-invitation.models.js';
import { sentMail } from '../utils/mail.js';
import { createHash, randomBytes } from 'node:crypto';
import {
  closeProjectSubscriber,
  closeProjectSubscribers,
  publishProjectEvent,
} from '../utils/project-events.js';
import { permanentlyDeleteProject as purgeProject } from '../utils/trash.js';

const getProjectListOptions = (req) => {
  const page = req.query.page === undefined ? 1 : Number(req.query.page);
  const limit = req.query.limit === undefined ? 10 : Number(req.query.limit);
  if (req.query.q !== undefined && typeof req.query.q !== 'string') {
    throw new apiError(400, 'q must be a string');
  }
  const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (!Number.isInteger(page) || page < 1) throw new apiError(400, 'page must be a positive integer');
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw new apiError(400, 'limit must be an integer between 1 and 50');
  }
  if (search.length > 100) throw new apiError(400, 'q cannot exceed 100 characters');
  return { page, limit, search };
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const createProject = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { name, description } = req.body;
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const [project] = await Project.create(
      [
        {
          name,
          description,
          createdBy: userId,
        },
      ],
      { session }
    );

    await ProjectMember.create(
      [
        {
          user: userId,
          project: project._id,
          role: UserRolesEnum.ADMIN,
        },
      ],
      { session }
    );

    await session.commitTransaction();
    session.endSession();

    await project.populate('createdBy', 'username avatar fullname');

    return res
      .status(201)
      .json(new apiResponse(201, project, 'project created successfully', true));
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    console.log('Error to create Project', error);
  }
});

const getProjects = asyncHandler(async (req, res) => {
  const { page, limit, search } = getProjectListOptions(req);
  let archivedFilter;
  if (req.query.archived !== undefined) {
    if (!['true', 'false'].includes(req.query.archived)) {
      throw new apiError(400, 'archived must be true or false');
    }
    archivedFilter = req.query.archived === 'true' ? { $ne: null } : null;
  }

  const memberships = await ProjectMember.find({ user: req.user._id }).select('project role').lean();
  const roleByProject = new Map(
    memberships.map((membership) => [membership.project.toString(), membership.role])
  );
  const projectFilter = {
    _id: { $in: memberships.map((membership) => membership.project) },
    deletedAt: null,
  };
  if (archivedFilter !== undefined) projectFilter.archivedAt = archivedFilter;
  if (search) {
    const expression = new RegExp(escapeRegex(search), 'i');
    projectFilter.$or = [{ name: expression }, { description: expression }];
  }

  const totalCount = await Project.countDocuments(projectFilter);
  const totalPages = Math.ceil(totalCount / limit);
  const currentPage = Math.min(page, Math.max(1, totalPages));
  const projects = await Project.find(projectFilter)
    .sort({ createdAt: -1, _id: -1 })
    .skip((currentPage - 1) * limit)
    .limit(limit)
    .select('name description createdAt updatedAt archivedAt')
    .lean();
  const data = projects.map((project) => ({
    ...project,
    role: roleByProject.get(project._id.toString()),
  }));

  return res.status(200).json(
    new apiResponse(
      200,
      { projects: data, totalCount, page: currentPage, limit, totalPages },
      'Project get successfully'
    )
  );
});

const getProjectsById = asyncHandler(async (req, res) => {
  const { projectId } = req.params;

  const project = await Project.findOne({ _id: projectId, deletedAt: null }).populate(
    'createdBy',
    'fullname avatar username'
  );

  if (!project) {
    throw new apiError(404, 'Project not found ', false);
  }

  return res.status(200).json(new apiResponse(200, project, 'Project fetch successfully', true));
});

const updateProject = asyncHandler(async (req, res) => {
  const { projectId } = req.params;
  const { name, description } = req.body;

  const project = await Project.findById(projectId);

  if (!project) {
    throw new apiError(404, 'project not found', false);
  }

  const member = await ProjectMember.findOne({
    user: new mongoose.Types.ObjectId(req.user._id),
    project: new mongoose.Types.ObjectId(projectId),
    role: UserRolesEnum.ADMIN,
  });

  if (!member) {
    throw new apiError(404, 'Only admin can update this project', false);
  }

  const updatedProject = await Project.findByIdAndUpdate(
    projectId,
    {
      name,
      description,
    },
    { new: true }
  ).populate('createdBy', 'username avatar fullname');

  if (!updateProject) {
    throw new apiError(404, 'Project while update not found', false);
  }

  publishProjectEvent(projectId, 'project.updated');
  return res
    .status(200)
    .json(new apiResponse(200, updatedProject, 'project update successfully', true));
});

const archiveProject = asyncHandler(async (req, res) => {
  const { projectId } = req.params;
  const member = await ProjectMember.findOne({
    project: projectId,
    user: req.user._id,
    role: UserRolesEnum.ADMIN,
  });
  if (!member) throw new apiError(403, 'Only project admins can archive projects');

  const project = await Project.findOneAndUpdate(
    { _id: projectId, deletedAt: null },
    { archivedAt: req.body.archived ? new Date() : null },
    { new: true }
  );
  if (!project) throw new apiError(404, 'Project not found');

  publishProjectEvent(projectId, req.body.archived ? 'project.archived' : 'project.unarchived');
  return res.status(200).json(
    new apiResponse(200, project, req.body.archived ? 'Project archived' : 'Project restored')
  );
});

const getTrashedProjects = asyncHandler(async (req, res) => {
  const { page, limit, search } = getProjectListOptions(req);
  const memberships = await ProjectMember.find({
    user: req.user._id,
    role: UserRolesEnum.ADMIN,
  }).select('project');
  const filter = {
    _id: { $in: memberships.map((member) => member.project) },
    deletedAt: { $ne: null },
  };
  if (search) {
    const expression = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: expression }, { description: expression }];
  }
  const totalCount = await Project.countDocuments(filter);
  const totalPages = Math.ceil(totalCount / limit);
  const currentPage = Math.min(page, Math.max(1, totalPages));
  const projects = await Project.find(filter)
    .sort({ deletedAt: -1, _id: -1 })
    .skip((currentPage - 1) * limit)
    .limit(limit)
    .select('name description createdAt archivedAt deletedAt deletedBy')
    .populate('deletedBy', 'fullname username')
    .lean();
  return res.status(200).json(
    new apiResponse(
      200,
      { projects, totalCount, page: currentPage, limit, totalPages },
      'Project trash fetched successfully'
    )
  );
});

const restoreProject = asyncHandler(async (req, res) => {
  const { projectId } = req.params;
  const member = await ProjectMember.findOne({
    project: projectId,
    user: req.user._id,
    role: UserRolesEnum.ADMIN,
  });
  if (!member) throw new apiError(403, 'Only project admins can restore projects');

  const project = await Project.findOneAndUpdate(
    { _id: projectId, deletedAt: { $ne: null } },
    { $set: { deletedAt: null, deletedBy: null } },
    { new: true }
  );
  if (!project) throw new apiError(404, 'Trashed project not found');
  publishProjectEvent(projectId, 'project.restored');
  return res.status(200).json(new apiResponse(200, project, 'Project restored successfully'));
});

const permanentlyDeleteProject = asyncHandler(async (req, res) => {
  const { projectId } = req.params;
  const member = await ProjectMember.findOne({
    project: projectId,
    user: req.user._id,
    role: UserRolesEnum.ADMIN,
  });
  if (!member) throw new apiError(403, 'Only project admins can permanently delete projects');

  const project = await Project.findOne({ _id: projectId, deletedAt: { $ne: null } });
  if (!project) throw new apiError(404, 'Trashed project not found');
  await purgeProject(project);
  return res.status(200).json(new apiResponse(200, {}, 'Project permanently deleted'));
});

const deleteProject = asyncHandler(async (req, res) => {
  const { projectId } = req.params;

  const member = await ProjectMember.findOne({
    user: new mongoose.Types.ObjectId(req.user._id),
    project: new mongoose.Types.ObjectId(projectId),
    role: UserRolesEnum.ADMIN,
  });

  if (!member) {
    throw new apiError(404, 'Only admin can delete this project', false);
  }

  const project = await Project.findOneAndUpdate(
    { _id: projectId, deletedAt: null },
    { $set: { deletedAt: new Date(), deletedBy: req.user._id } },
    { new: true }
  );

  if (!project) {
    throw new apiError(404, 'project not found', false);
  }

  publishProjectEvent(projectId, 'project.trashed');
  closeProjectSubscribers(projectId);

  return res.status(200).json(new apiResponse(200, {}, 'Project moved to trash', true));
});

const addMemberToProject = asyncHandler(async (req, res) => {
  // console.log('user inside controller ==', req.user);

  const { projectId } = req.params;
  const { email, role } = req.body;

  const user = await User.findOne({ email });

  if (!user) {
    throw new apiError(404, 'User not found', false);
  }

  const exist = await ProjectMember.findOne({
    project: projectId,
    user: user._id,
  });

  if (exist) {
    throw new apiError(400, 'User already a member of this project', false);
  }

  const member = await ProjectMember.create({
    user: user._id,
    project: projectId,
    role: role,
  });
  const project = await Project.findById(projectId).select('name');

  await logActivity({
    project: projectId,
    actor: req.user._id,
    action: 'member_added',
    meta: { member: user.username },
  });
  await createNotification({
    userId: user._id,
    actorId: req.user._id,
    type: 'member_added',
    message: `You were added to project "${project?.name || 'a project'}".`,
    link: `/projects/${projectId}`,
  });
  publishProjectEvent(projectId, 'member.added');

  return res.status(201).json(new apiResponse(201, member, 'Member added successfully', true));
});

const createProjectInvitation = asyncHandler(async (req, res) => {
  const { projectId } = req.params;
  const email = req.body.email.toLowerCase();
  const { role } = req.body;
  const frontendUrl = process.env.FRONTEND_URL;
  if (!frontendUrl) throw new apiError(500, 'Invitation links are not configured');
  const project = await Project.findById(projectId).select('name');

  if (!project) throw new apiError(404, 'Project not found');

  const invitedUser = await User.findOne({ email }).select('_id');
  if (invitedUser) {
    const existingMember = await ProjectMember.exists({
      project: projectId,
      user: invitedUser._id,
    });
    if (existingMember) throw new apiError(409, 'This user is already a project member');
  }

  await ProjectInvitation.deleteMany({
    project: projectId,
    email,
    acceptedAt: null,
  });

  const token = randomBytes(32).toString('hex');
  const invitation = await ProjectInvitation.create({
    email,
    project: projectId,
    invitedBy: req.user._id,
    role,
    tokenHash: createHash('sha256').update(token).digest('hex'),
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });
  const inviteUrl = `${frontendUrl.replace(/\/$/, '')}/accept-invite/${token}`;
  const emailSent = await sentMail({
    email,
    subject: `Invitation to join ${project.name}`,
    mailGenContent: {
      body: {
        name: email,
        intro: `You have been invited to join the project "${project.name}".`,
        action: {
          instructions: 'Accept the invitation within 7 days:',
          button: {
            color: '#2563eb',
            text: 'Accept invitation',
            link: inviteUrl,
          },
        },
      },
    },
  });

  if (!emailSent) {
    await invitation.deleteOne();
    throw new apiError(502, 'Invitation email could not be sent. Please try again.');
  }

  return res.status(201).json(
    new apiResponse(201, { email, role, expiresAt: invitation.expiresAt }, 'Invitation sent successfully')
  );
});

const acceptProjectInvitation = asyncHandler(async (req, res) => {
  const tokenHash = createHash('sha256').update(req.body.token).digest('hex');
  const email = req.user.email.toLowerCase();
  const invitation = await ProjectInvitation.findOneAndUpdate(
    {
      tokenHash,
      email,
      acceptedAt: null,
      expiresAt: { $gt: new Date() },
    },
    { $set: { acceptedAt: new Date() } },
    { new: true }
  ).select('+tokenHash');

  if (!invitation) {
    throw new apiError(404, 'Invitation is invalid, expired, or belongs to another account');
  }

  try {
    const existingMember = await ProjectMember.exists({
      project: invitation.project,
      user: req.user._id,
    });
    if (existingMember) throw new apiError(409, 'You are already a member of this project');

    const member = await ProjectMember.create({
      user: req.user._id,
      project: invitation.project,
      role: invitation.role,
    });
    const project = await Project.findOne({
      _id: invitation.project,
      deletedAt: null,
    }).select('name');
    if (!project) throw new apiError(404, 'Project not found');
    await logActivity({
      project: invitation.project,
      actor: req.user._id,
      action: 'member_added',
      meta: { member: req.user.username },
    });
    await createNotification({
      userId: req.user._id,
      actorId: req.user._id,
      type: 'member_added',
      message: `You joined project "${project?.name || 'a project'}".`,
      link: `/projects/${invitation.project}`,
    });
    publishProjectEvent(invitation.project, 'member.added');

    return res.status(200).json(
      new apiResponse(
        200,
        { projectId: invitation.project, member },
        'Project invitation accepted successfully'
      )
    );
  } catch (error) {
    await ProjectInvitation.updateOne(
      { _id: invitation._id, acceptedAt: invitation.acceptedAt },
      { $set: { acceptedAt: null } }
    );
    throw error;
  }
});

const getProjectMembers = asyncHandler(async (req, res) => {
  const { projectId } = req.params;
  // console.log(projectId);g

  const members = await ProjectMember.find({
    project: projectId,
  }).populate('user', 'fullname avatar username email');

  if (!members) {
    throw new apiError(400, 'membs not found', false);
  }

  return res.status(200).json(new apiResponse(200, members, 'membes fetch successfully'));
});

const updateProjectMembers = asyncHandler(async (req, res) => {
  const { projectId, memberId } = req.params;
  const { email } = req.body;
  const previousMember = await ProjectMember.findById(memberId).select('user project');

  const newUser = await User.findOne({ email });
  // console.log(newUser);

  if (!newUser) {
    throw new apiError(400, 'User not found', false);
  }

  const alreadyMember = await ProjectMember.findOne({
    user: newUser._id,
    project: projectId,
  });

  if (alreadyMember) {
    throw new apiError(400, 'User is already a member', false);
  }

  const updatedMamber = await ProjectMember.findByIdAndUpdate(
    memberId,
    {
      user: newUser._id,
    },
    { new: true }
  ).populate('user', 'fullname avatar username');

  if (!updatedMamber) {
    throw new apiError(401, 'mamber not updated', false);
  }

  if (previousMember && previousMember.user.toString() !== newUser._id.toString()) {
    closeProjectSubscriber(projectId, previousMember.user);
  }
  publishProjectEvent(projectId, 'member.updated');
  return res.status(200).json(new apiResponse(200, updatedMamber, 'Member update successfully'));
});

const updateMemberRole = asyncHandler(async (req, res) => {
  const { memberId } = req.params;
  const { role } = req.body;

  // 3. Update role
  const updated = await ProjectMember.findByIdAndUpdate(memberId, { role }, { new: true }).populate(
    'user',
    'fullname avatar username'
  );

  if (!updated) {
    throw new apiError(404, 'Member not found');
  }

  publishProjectEvent(updated.project, 'member.role_changed');
  return res.status(200).json(new apiResponse(200, updated, 'Role updated successfully'));
});

const deleteMember = asyncHandler(async (req, res) => {
  const { memberId } = req.params;

  const member = await ProjectMember.findByIdAndDelete(memberId).populate('user', 'fullname avatar username');

  if (!member) {
    throw new apiError(400, 'mamber not found', false);
  }

  await logActivity({
    project: member.project,
    actor: req.user._id,
    action: 'member_removed',
    meta: { member: member.user?.username },
  });

  closeProjectSubscriber(member.project, member.user?._id || member.user);
  publishProjectEvent(member.project, 'member.removed');
  return res.status(200).json(new apiResponse(200, member, 'Member delete successfully'));
});

export {
  createProject,
  getProjects,
  getProjectsById,
  updateProject,
  archiveProject,
  deleteProject,
  getTrashedProjects,
  restoreProject,
  permanentlyDeleteProject,
  addMemberToProject,
  createProjectInvitation,
  acceptProjectInvitation,
  getProjectMembers,
  updateProjectMembers,
  updateMemberRole,
  deleteMember,
};
