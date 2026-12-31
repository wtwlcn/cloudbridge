-- CreateTable
CREATE TABLE `AdminUser` (
    `id` VARCHAR(191) NOT NULL,
    `username` VARCHAR(50) NOT NULL,
    `passwordHash` VARCHAR(255) NOT NULL,
    `displayName` VARCHAR(50) NOT NULL,
    `role` ENUM('SUPERADMIN', 'EDITOR') NOT NULL DEFAULT 'EDITOR',
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `lastLoginAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `AdminUser_username_key`(`username`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `StudentUser` (
    `id` VARCHAR(191) NOT NULL,
    `username` VARCHAR(20) NOT NULL,
    `email` VARCHAR(120) NULL,
    `passwordHash` VARCHAR(255) NOT NULL,
    `recoveryCodeHash` VARCHAR(255) NULL,
    `nickname` VARCHAR(24) NOT NULL,
    `region` ENUM('HK', 'MO') NULL,
    `districtCode` VARCHAR(12) NULL,
    `status` ENUM('ACTIVE', 'MUTED', 'BANNED', 'DELETED') NOT NULL DEFAULT 'ACTIVE',
    `trustLevel` ENUM('NEW', 'VERIFIED', 'TRUSTED') NOT NULL DEFAULT 'NEW',
    `emailVerifiedAt` DATETIME(3) NULL,
    `inviteCodeId` VARCHAR(191) NULL,
    `lastLoginAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `deletedAt` DATETIME(3) NULL,

    UNIQUE INDEX `StudentUser_username_key`(`username`),
    UNIQUE INDEX `StudentUser_email_key`(`email`),
    INDEX `StudentUser_status_createdAt_idx`(`status`, `createdAt`),
    INDEX `StudentUser_region_districtCode_idx`(`region`, `districtCode`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `EmailToken` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `type` ENUM('VERIFY_EMAIL', 'RESET_PASSWORD') NOT NULL,
    `tokenHash` VARCHAR(64) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `usedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `EmailToken_tokenHash_key`(`tokenHash`),
    INDEX `EmailToken_userId_type_idx`(`userId`, `type`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `InviteCode` (
    `id` VARCHAR(191) NOT NULL,
    `code` VARCHAR(32) NOT NULL,
    `label` VARCHAR(80) NOT NULL,
    `region` ENUM('HK', 'MO') NULL,
    `districtCode` VARCHAR(12) NULL,
    `maxUses` INTEGER NOT NULL DEFAULT 50,
    `usedCount` INTEGER NOT NULL DEFAULT 0,
    `expiresAt` DATETIME(3) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdByAdminId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `InviteCode_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `District` (
    `code` VARCHAR(12) NOT NULL,
    `region` ENUM('HK', 'MO') NOT NULL,
    `nameZhCn` VARCHAR(30) NOT NULL,
    `nameZhTw` VARCHAR(30) NOT NULL,
    `nameEn` VARCHAR(60) NOT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,

    PRIMARY KEY (`code`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Question` (
    `id` VARCHAR(191) NOT NULL,
    `region` ENUM('HK', 'MO') NOT NULL,
    `districtCode` VARCHAR(12) NOT NULL,
    `nickname` VARCHAR(24) NULL,
    `title` VARCHAR(80) NOT NULL,
    `content` TEXT NOT NULL,
    `titleHk` VARCHAR(80) NULL,
    `contentHk` TEXT NULL,
    `sourceLocale` ENUM('ZH_CN', 'ZH_TW') NOT NULL DEFAULT 'ZH_CN',
    `topic` ENUM('AIRCRAFT', 'PRINCIPLES', 'SPACE', 'CAREER', 'OTHER') NOT NULL DEFAULT 'OTHER',
    `status` ENUM('PENDING', 'PUBLISHED', 'ANSWERED', 'REJECTED', 'CLOSED') NOT NULL DEFAULT 'PENDING',
    `userId` VARCHAR(40) NULL,
    `visitorHash` VARCHAR(64) NULL,
    `ipHash` VARCHAR(64) NULL,
    `answerCount` INTEGER NOT NULL DEFAULT 0,
    `viewCount` INTEGER NOT NULL DEFAULT 0,
    `rejectReason` VARCHAR(200) NULL,
    `isSeed` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `publishedAt` DATETIME(3) NULL,
    `deletedAt` DATETIME(3) NULL,

    INDEX `Question_status_region_districtCode_idx`(`status`, `region`, `districtCode`),
    INDEX `Question_status_createdAt_idx`(`status`, `createdAt`),
    INDEX `Question_userId_createdAt_idx`(`userId`, `createdAt`),
    INDEX `Question_visitorHash_createdAt_idx`(`visitorHash`, `createdAt`),
    INDEX `Question_topic_status_idx`(`topic`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Answer` (
    `id` VARCHAR(191) NOT NULL,
    `questionId` VARCHAR(191) NOT NULL,
    `authorId` VARCHAR(191) NOT NULL,
    `authorName` VARCHAR(50) NOT NULL,
    `content` TEXT NOT NULL,
    `contentHk` TEXT NULL,
    `isOfficial` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `deletedAt` DATETIME(3) NULL,

    INDEX `Answer_questionId_createdAt_idx`(`questionId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `KnowledgeArticle` (
    `id` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(80) NOT NULL,
    `category` VARCHAR(30) NOT NULL,
    `titleZhCn` VARCHAR(100) NOT NULL,
    `titleZhTw` VARCHAR(100) NOT NULL,
    `excerptZhCn` VARCHAR(200) NULL,
    `excerptZhTw` VARCHAR(200) NULL,
    `contentZhCn` LONGTEXT NOT NULL,
    `contentZhTw` LONGTEXT NOT NULL,
    `coverUrl` VARCHAR(255) NULL,
    `status` ENUM('DRAFT', 'PUBLISHED') NOT NULL DEFAULT 'DRAFT',
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `publishedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `KnowledgeArticle_slug_key`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Announcement` (
    `id` VARCHAR(191) NOT NULL,
    `titleZhCn` VARCHAR(80) NOT NULL,
    `titleZhTw` VARCHAR(80) NOT NULL,
    `bodyZhCn` VARCHAR(300) NULL,
    `bodyZhTw` VARCHAR(300) NULL,
    `link` VARCHAR(255) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT false,
    `startsAt` DATETIME(3) NULL,
    `endsAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `SensitiveWord` (
    `id` VARCHAR(191) NOT NULL,
    `word` VARCHAR(50) NOT NULL,
    `category` VARCHAR(30) NOT NULL DEFAULT 'general',
    `enabled` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `SensitiveWord_word_key`(`word`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AuditLog` (
    `id` VARCHAR(191) NOT NULL,
    `actorType` ENUM('ADMIN', 'USER', 'SYSTEM') NOT NULL DEFAULT 'SYSTEM',
    `actorAdminId` VARCHAR(191) NULL,
    `actorUserId` VARCHAR(191) NULL,
    `action` VARCHAR(50) NOT NULL,
    `targetType` VARCHAR(30) NOT NULL,
    `targetId` VARCHAR(40) NULL,
    `detail` JSON NULL,
    `ipHash` VARCHAR(64) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `AuditLog_createdAt_idx`(`createdAt`),
    INDEX `AuditLog_actorUserId_createdAt_idx`(`actorUserId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Setting` (
    `key` VARCHAR(50) NOT NULL,
    `value` JSON NOT NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `StudentUser` ADD CONSTRAINT `StudentUser_districtCode_fkey` FOREIGN KEY (`districtCode`) REFERENCES `District`(`code`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StudentUser` ADD CONSTRAINT `StudentUser_inviteCodeId_fkey` FOREIGN KEY (`inviteCodeId`) REFERENCES `InviteCode`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EmailToken` ADD CONSTRAINT `EmailToken_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `StudentUser`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InviteCode` ADD CONSTRAINT `InviteCode_createdByAdminId_fkey` FOREIGN KEY (`createdByAdminId`) REFERENCES `AdminUser`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Question` ADD CONSTRAINT `Question_districtCode_fkey` FOREIGN KEY (`districtCode`) REFERENCES `District`(`code`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Question` ADD CONSTRAINT `Question_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `StudentUser`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Answer` ADD CONSTRAINT `Answer_questionId_fkey` FOREIGN KEY (`questionId`) REFERENCES `Question`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Answer` ADD CONSTRAINT `Answer_authorId_fkey` FOREIGN KEY (`authorId`) REFERENCES `AdminUser`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AuditLog` ADD CONSTRAINT `AuditLog_actorAdminId_fkey` FOREIGN KEY (`actorAdminId`) REFERENCES `AdminUser`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AuditLog` ADD CONSTRAINT `AuditLog_actorUserId_fkey` FOREIGN KEY (`actorUserId`) REFERENCES `StudentUser`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
