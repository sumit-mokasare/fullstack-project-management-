import { Router } from 'express';
import { isProjctAdmin, verifyJwt } from '../middlewares/auth.middleswares.js';
import { validate } from '../middlewares/validator.middleware.js';
import {
  addProjectMemberSchema,
  acceptProjectInvitationSchema,
  archiveProjectSchema,
  createProjectSchema,
  projectInvitationSchema,
  replaceProjectMemberSchema,
  updateMemberRoleSchema,
  updateProjectSchema,
} from './project.schemas.js';
import { upload } from '../middlewares/multer.middleware.js';
import {
  addMemberToProject,
  acceptProjectInvitation,
  createProjectInvitation,
  createProject,
  archiveProject,
  deleteMember,
  deleteProject,
  getProjectMembers,
  getProjects,
  getProjectsById,
  getTrashedProjects,
  restoreProject,
  permanentlyDeleteProject,
  updateMemberRole,
  updateProject,
  updateProjectMembers,
} from '../controller/project.controller.js';
import { UserRolesEnum } from '../utils/constants.js';

const router = Router();

router.use(verifyJwt);
router.use(upload.none());

// ===== project routes ==== 

router.route('/createProject').post(validate(createProjectSchema), createProject);
router
  .route('/invitations/accept')
  .post(validate(acceptProjectInvitationSchema), acceptProjectInvitation);
router.route('/getProject').get(getProjects);
router.route('/trash').get(getTrashedProjects);
router.route('/trash/:projectId').delete(permanentlyDeleteProject);
router.route('/:projectId/restore').post(restoreProject);
router
  .route('/:projectId/archive')
  .patch(validate(archiveProjectSchema), archiveProject);
router
  .route('/:projectId')
  .get(getProjectsById)
  .patch(isProjctAdmin([UserRolesEnum.ADMIN]), validate(updateProjectSchema), updateProject)
  .delete(deleteProject);

  // ===== project Member routes ==== 

router
  .route('/:projectId/member')
  .post(
    isProjctAdmin([UserRolesEnum.ADMIN]),
    validate(addProjectMemberSchema),
    addMemberToProject
  );
router
  .route('/:projectId/invitations')
  .post(
    isProjctAdmin([UserRolesEnum.ADMIN]),
    validate(projectInvitationSchema),
    createProjectInvitation
  );
router.route('/getMember/:projectId').get(getProjectMembers);
router
  .route('/:projectId/member/:memberId')
  .patch(
    isProjctAdmin([UserRolesEnum.ADMIN]),
    validate(replaceProjectMemberSchema),
    updateProjectMembers
  )
  .post(
    isProjctAdmin([UserRolesEnum.ADMIN]),
    validate(updateMemberRoleSchema),
    updateMemberRole
  )
  .delete(isProjctAdmin([UserRolesEnum.ADMIN]), deleteMember);


export default router;
