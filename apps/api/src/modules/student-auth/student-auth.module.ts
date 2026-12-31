import { Module } from '@nestjs/common';
import { QuestionsModule } from '../questions/questions.module';
import { StudentAuthController } from './student-auth.controller';
import { StudentAuthService } from './student-auth.service';

@Module({
  imports: [QuestionsModule],
  controllers: [StudentAuthController],
  providers: [StudentAuthService],
  exports: [StudentAuthService],
})
export class StudentAuthModule {}
