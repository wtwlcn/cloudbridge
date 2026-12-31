-- AlterTable
ALTER TABLE `district` MODIFY `region` ENUM('HK', 'MO', 'GD') NOT NULL;

-- AlterTable
ALTER TABLE `invitecode` MODIFY `region` ENUM('HK', 'MO', 'GD') NULL;

-- AlterTable
ALTER TABLE `question` MODIFY `region` ENUM('HK', 'MO', 'GD') NOT NULL;

-- AlterTable
ALTER TABLE `studentuser` MODIFY `region` ENUM('HK', 'MO', 'GD') NULL;
