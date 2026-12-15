import unittest
from unittest.mock import patch

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.data.weekly_questions import WEEKLY_QUESTION_BANK
from app.models import Base, Submission, TwistAttempt, User
from app.routes.learning import (
    check_twist1_pattern,
    get_leaderboard,
    get_next_revision_task,
    get_teacher_insights,
    get_twist_spec,
    get_user_profile,
    get_weekly_test,
    matchmake_duel,
    run_break_my_code,
    seed_teacher_demo_class,
    submit_duel_match,
    submit_weekly_test,
    update_profile_avatar,
)
from app.schemas import (
    AvatarUpdateRequest,
    DuelSubmitRequest,
    ExecutionRunResponse,
    Twist1CheckRequest,
    Twist2BreakRequest,
    WeeklyAnswerItem,
    WeeklyTestSubmitRequest,
)


class Day11AndDay12Tests(unittest.TestCase):
    def setUp(self) -> None:
        self.engine = create_engine(
            "sqlite:///:memory:",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(bind=self.engine)
        self.SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=self.engine)
        self.db: Session = self.SessionLocal()
        self.student = User(name="Sakshi (You)", email="sakshi@test.dev", password_hash="x", role="student")
        self.teacher = User(name="Prof. Sharma", email="teacher@test.dev", password_hash="x", role="teacher")
        self.db.add_all([self.student, self.teacher])
        self.db.commit()
        self.db.refresh(self.student)
        self.db.refresh(self.teacher)

    def tearDown(self) -> None:
        self.db.close()
        Base.metadata.drop_all(bind=self.engine)
        self.engine.dispose()

    def test_twist1_break_my_code_and_revision_progression(self) -> None:
        spec = get_twist_spec("minimum-size-subarray-sum", db=self.db, current_user=self.student)
        self.assertEqual(spec.twist2_default_counterexample_target, 4)
        self.assertEqual(spec.twist2_default_counterexample_nums, [-2, 5])

        # Stage 0: Base not solved yet
        rev0 = get_next_revision_task("minimum-size-subarray-sum", db=self.db, current_user=self.student)
        self.assertIn("Base Problem", rev0.headline)

        # Mark base solved
        self.db.add(
            TwistAttempt(
                user_id=self.student.id,
                student_name=self.student.name,
                problem_slug="minimum-size-subarray-sum",
                base_solved=True,
            )
        )
        self.db.commit()

        rev1 = get_next_revision_task("minimum-size-subarray-sum", db=self.db, current_user=self.student)
        self.assertIn("Twist 1", rev1.headline)

        # Wrong Twist 1 guess
        bad_t1 = check_twist1_pattern(
            "minimum-size-subarray-sum",
            Twist1CheckRequest(selected_pattern="Breadth-First Search (BFS)", ui_lang="en"),
            db=self.db,
            current_user=self.student,
        )
        self.assertFalse(bad_t1.passed)

        # Correct Twist 1 guess
        ok_t1 = check_twist1_pattern(
            "minimum-size-subarray-sum",
            Twist1CheckRequest(selected_pattern="Sliding Window (Two Pointers)", ui_lang="hinglish"),
            db=self.db,
            current_user=self.student,
        )
        self.assertTrue(ok_t1.passed)

        rev2 = get_next_revision_task("minimum-size-subarray-sum", db=self.db, current_user=self.student)
        self.assertIn("Twist 2", rev2.headline)

        # Run Break My Code on target=4, nums=[-2, 5] (old algo returns 0, true answer is 1)
        with patch(
            "app.routes.learning.execute_on_judge0",
            return_value=ExecutionRunResponse(
                language="python",
                judge0_language_id=71,
                judge0_language_name="Python",
                status_id=3,
                status_description="Accepted",
                stdout="0\n",
                stderr="",
                compile_output="",
            ),
        ):
            t2 = run_break_my_code(
                "minimum-size-subarray-sum",
                Twist2BreakRequest(
                    prediction="no",
                    reason="Negative numbers break monotonic window sum.",
                    target=4,
                    nums=[-2, 5],
                    language="python",
                    ui_lang="hinglish",
                ),
                db=self.db,
                current_user=self.student,
            )
        self.assertTrue(t2.broken)
        self.assertEqual(t2.old_algo_output, "0")
        self.assertEqual(t2.true_optimal_output, "1")

        rev3 = get_next_revision_task("minimum-size-subarray-sum", db=self.db, current_user=self.student)
        self.assertIn("Next Sheet Topic", rev3.headline)

    def test_two_sum_and_binary_search_break_my_code(self) -> None:
        with patch(
            "app.routes.learning.execute_on_judge0",
            return_value=ExecutionRunResponse(
                language="python",
                judge0_language_id=71,
                judge0_language_name="Python",
                status_id=3,
                status_description="Accepted",
                stdout="0 0\n",
                stderr="",
                compile_output="",
            ),
        ):
            ts_break = run_break_my_code(
                "two-sum",
                Twist2BreakRequest(
                    prediction="no",
                    reason="Missing i != j check reuses index 0.",
                    target=6,
                    nums=[3, 2, 4],
                    language="python",
                    ui_lang="en",
                ),
                db=self.db,
                current_user=self.student,
            )
        self.assertTrue(ts_break.broken)
        self.assertEqual(ts_break.old_algo_output, "0 0")
        self.assertEqual(ts_break.true_optimal_output, "1 2")

        with patch(
            "app.routes.learning.execute_on_judge0",
            return_value=ExecutionRunResponse(
                language="python",
                judge0_language_id=71,
                judge0_language_name="Python",
                status_id=3,
                status_description="Accepted",
                stdout="-1\n",
                stderr="",
                compile_output="",
            ),
        ):
            bs_break = run_break_my_code(
                "binary-search",
                Twist2BreakRequest(
                    prediction="no",
                    reason="Rotated pivot breaks mid comparison.",
                    target=1,
                    nums=[4, 5, 6, 1, 2],
                    language="python",
                    ui_lang="en",
                ),
                db=self.db,
                current_user=self.student,
            )
        self.assertTrue(bs_break.broken)
        self.assertEqual(bs_break.old_algo_output, "-1")
        self.assertEqual(bs_break.true_optimal_output, "3")

    def test_teacher_demo_seed_and_weakest_concept_aggregation(self) -> None:
        seeded = seed_teacher_demo_class(db=self.db, current_user=self.teacher)
        self.assertEqual(seeded.total_students, 3)
        self.assertEqual(seeded.base_solved_count, 3)
        self.assertEqual(seeded.twist1_passed_count, 2)
        self.assertEqual(seeded.twist2_adapted_count, 1)
        self.assertIn("Twist 2", seeded.weakest_concept)

        # Idempotent re-seed does not duplicate peer rows
        insights = seed_teacher_demo_class(db=self.db, current_user=self.teacher)
        self.assertEqual(insights.total_students, 3)
        fetched = get_teacher_insights(db=self.db, current_user=self.teacher)
        self.assertEqual(len(fetched.students), 3)

    def test_weekly_test_prioritizes_solved_pool_and_grants_rewards(self) -> None:
        self.db.add(
            Submission(
                user_id=self.student.id,
                problem_slug="two-sum",
                language="python",
                source_code="class Solution: pass",
                verdict="Accepted",
                passed_count=4,
                total_count=4,
            )
        )
        self.db.commit()

        weekly = get_weekly_test(db=self.db, current_user=self.student)
        self.assertEqual(len(weekly.questions), 4)
        self.assertGreaterEqual(weekly.solved_pool_count, 1)
        solved_items = [q for q in weekly.questions if q.source_pool == "Your Solved Pool"]
        self.assertGreaterEqual(len(solved_items), 1)

        answer_map = {q.question_id: q.correct_option for q in WEEKLY_QUESTION_BANK}
        sub_res = submit_weekly_test(
            WeeklyTestSubmitRequest(
                answers=[
                    WeeklyAnswerItem(
                        question_id=q.question_id,
                        selected_option=answer_map[q.question_id],
                    )
                    for q in weekly.questions
                ]
            ),
            db=self.db,
            current_user=self.student,
        )
        self.assertEqual(sub_res.score_percent, 100)
        self.assertTrue(sub_res.bonus_unlocked)
        self.assertEqual(sub_res.coins_earned, 120)

        prof = get_user_profile(db=self.db, current_user=self.student)
        self.assertEqual(prof.solved_total, 1)
        self.assertGreaterEqual(prof.coins, 120)
        self.assertGreaterEqual(prof.streak_days, 1)
        self.assertEqual(len(prof.activity_calendar), 84)
        unlocked_ids = {b.id for b in prof.badges if b.unlocked}
        self.assertIn("first-solve", unlocked_ids)
        self.assertIn("weekly-champion", unlocked_ids)

    def test_avatar_leaderboard_and_1v1_computer_arena(self) -> None:
        updated = update_profile_avatar(
            AvatarUpdateRequest(avatar_url="data:image/png;base64,iVBORw0KGgo="),
            db=self.db,
            current_user=self.student,
        )
        self.assertTrue(updated.avatar_url.startswith("data:image/png"))

        duel = matchmake_duel(mode="bot", db=self.db, current_user=self.student)
        self.assertEqual(duel.opponent_type, "bot")
        self.assertEqual(len(duel.questions), 4)

        answer_map = {q.question_id: q.correct_option for q in WEEKLY_QUESTION_BANK}
        duel_res = submit_duel_match(
            duel.match_id,
            DuelSubmitRequest(
                answers=[
                    WeeklyAnswerItem(
                        question_id=q.question_id,
                        selected_option=answer_map[q.question_id],
                    )
                    for q in duel.questions
                ],
                elapsed_seconds=22,
            ),
            db=self.db,
            current_user=self.student,
        )
        self.assertEqual(duel_res.outcome, "win")
        self.assertEqual(duel_res.coins_earned, 50)

        lb = get_leaderboard(db=self.db, current_user=self.student)
        self.assertGreaterEqual(len(lb.entries), 1)
        self.assertIsNotNone(lb.current_user_rank)


if __name__ == "__main__":
    unittest.main()
